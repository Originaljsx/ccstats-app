#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod files;
mod log;
mod results;
mod site;
mod update;

use log::{Batch, Logs, Visits};
use serde::Serialize;
use serde_json::Value;
use std::path::PathBuf;
use std::sync::{Mutex, PoisonError};
use std::thread;
use std::time::Duration;
use tauri::ipc::{Channel, InvokeBody, Request, Response};
use tauri::{AppHandle, Manager, State, WebviewWindow};

const ACT: &str = "Advanced Combat Tracker";
const NEW_LINES: Duration = Duration::from_secs(1);

#[derive(Default)]
struct Reading(Mutex<Option<Logs>>);

type Result<T> = std::result::Result<T, String>;

fn text(error: impl ToString) -> String {
    error.to_string()
}

fn data_folder(app: &AppHandle) -> Result<PathBuf> {
    app.path().app_data_dir().map_err(text)
}

/// Empty if it isn't there.
#[tauri::command(async)]
fn read_file(app: AppHandle, name: &str) -> Result<Response> {
    let path = files::path_in(&data_folder(&app)?, name).map_err(text)?;
    match std::fs::read(path) {
        Ok(bytes) => Ok(Response::new(bytes)),
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => Ok(Response::new(vec![])),
        Err(error) => Err(text(error)),
    }
}

#[tauri::command(async)]
fn write_file(app: AppHandle, request: Request) -> Result<()> {
    let name = request
        .headers()
        .get("name")
        .and_then(|name| name.to_str().ok())
        .ok_or("No name")?;
    let InvokeBody::Raw(bytes) = request.body() else {
        return Err("No bytes".into());
    };
    let path = files::path_in(&data_folder(&app)?, name).map_err(text)?;
    files::save(&path, bytes).map_err(text)
}

/// Empty if it can't be downloaded and never was.
#[tauri::command(async)]
fn model(app: AppHandle, path: &str) -> Result<Response> {
    let folder = app.path().app_cache_dir().map_err(text)?;
    Ok(Response::new(
        files::model(&folder, path).unwrap_or_default(),
    ))
}

/// `source` is ACT, IINACT or a folder.
fn log_folder(app: &AppHandle, source: &str) -> Result<PathBuf> {
    let paths = app.path();
    Ok(match source {
        "ACT" => {
            let act = paths.data_dir().map_err(text)?.join(ACT);
            log::act_folder(&act).unwrap_or_else(|| act.join("FFXIVLogs"))
        }
        "IINACT" => match log::iinact_folder(&paths.data_dir().map_err(text)?) {
            Some(folder) => folder,
            None => paths.document_dir().map_err(text)?.join("IINACT"),
        },
        folder => log::within(folder.into()),
    })
}

/// Shown in the settings.
#[derive(Serialize)]
struct LogFolder {
    path: PathBuf,
    exists: bool,
    logs: usize,
    newest: Option<String>,
}

#[tauri::command(async)]
fn find_logs(app: AppHandle, source: &str) -> Result<LogFolder> {
    let path = log_folder(&app, source)?;
    let mut logs = log::list(&path);
    Ok(LogFolder {
        exists: path.is_dir(),
        logs: logs.len(),
        newest: logs.pop(),
        path,
    })
}

/// None if it was cancelled. Opens in the folder that's used now.
#[tauri::command(async)]
fn choose_folder(window: WebviewWindow, source: &str) -> Result<Option<PathBuf>> {
    let start = log_folder(window.app_handle(), source)?;
    let mut dialog = rfd::FileDialog::new().set_parent(&window);
    if start.is_dir() {
        dialog = dialog.set_directory(start);
    }
    Ok(dialog.pick_folder())
}

#[tauri::command(async)]
fn list_logs(app: AppHandle, source: &str) -> Result<Vec<String>> {
    Ok(log::list(&log_folder(&app, source)?))
}

#[tauri::command(async)]
fn find_visits(app: AppHandle, source: &str, file: &str) -> Result<Visits> {
    log::find_visits(&log_folder(&app, source)?, file).map_err(text)
}

#[tauri::command(async)]
fn read_visit(app: AppHandle, source: &str, file: &str, from: u64, to: u64) -> Result<Response> {
    log::read_visit(&log_folder(&app, source)?, file, from, to)
        .map(Response::new)
        .map_err(text)
}

/// Goes on in the log `file`, and then the ones after it. Empty if there was
/// no log yet.
#[tauri::command(async)]
fn open_logs(
    app: AppHandle,
    reading: State<Reading>,
    source: &str,
    file: &str,
    at: u64,
) -> Result<()> {
    let new = Logs::new(log_folder(&app, source)?, file, at).map_err(text)?;
    let mut logs = reading.0.lock().unwrap_or_else(PoisonError::into_inner);
    *logs = Some(new);
    Ok(())
}

#[tauri::command(async)]
fn read_logs(reading: State<Reading>) -> Result<Batch> {
    let read = || {
        let mut logs = reading.0.lock().unwrap_or_else(PoisonError::into_inner);
        logs.as_mut()
            .map_or_else(|| Ok(Batch::default()), Logs::read)
    };
    let batch = read().map_err(text)?;
    if !batch.text.is_empty() {
        return Ok(batch);
    }
    thread::sleep(NEW_LINES);
    read().map_err(text)
}

#[tauri::command]
fn watch_results(on_results: Channel<Value>) {
    thread::spawn(move || results::watch(|found| on_results.send(found).is_ok()));
}

fn main() {
    let app = tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .manage(Reading::default())
        .manage(update::Ready::default())
        .invoke_handler(tauri::generate_handler![
            read_file,
            write_file,
            model,
            list_logs,
            find_logs,
            choose_folder,
            find_visits,
            read_visit,
            open_logs,
            read_logs,
            watch_results,
            site::call_site,
            update::find_update,
            update::install_update
        ]);
    if let Err(error) = app.run(tauri::generate_context!()) {
        eprintln!("{error}");
    }
}
