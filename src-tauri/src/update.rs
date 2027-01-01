//! Updates from the repo's releases. Each has the installer and a latest.json
//! with its version and hash.

use crate::files::web_config;
use serde::Deserialize;
use sha2::{Digest, Sha256};
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::sync::{Mutex, PoisonError};
use std::time::Duration;
use tauri::{AppHandle, Manager, State};

const RELEASES: &str = "https://github.com/Originaljsx/ccstats-app/releases/latest/download";
/// Another address, to try updates out.
const RELEASES_VAR: &str = "CCSTATS_RELEASES";
const INSTALLER: &str = "ccstats-setup.exe";
const TIMEOUT: Duration = Duration::from_secs(300);
const MAX_SIZE: u64 = 100 << 20;
/// Shows its progress, starts the app again and keeps its shortcuts as they are.
const INSTALLER_ARGS: [&str; 3] = ["/P", "/R", "/UPDATE"];

type Result<T> = std::result::Result<T, String>;

#[derive(Clone, Deserialize)]
struct Latest {
    version: String,
    sha256: String,
}

/// Downloaded and ready to install.
#[derive(Default)]
pub struct Ready(Mutex<Option<(PathBuf, Latest)>>);

fn text(error: impl ToString) -> String {
    error.to_string()
}

fn numbers(version: &str) -> Option<[u32; 3]> {
    let parts: Option<Vec<u32>> = version.split('.').map(|n| n.parse().ok()).collect();
    parts?.try_into().ok()
}

fn is_newer(version: &str, than: &str) -> bool {
    matches!((numbers(version), numbers(than)), (Some(a), Some(b)) if a > b)
}

fn is_right(bytes: &[u8], latest: &Latest) -> bool {
    let hash: String = Sha256::digest(bytes)
        .iter()
        .map(|byte| format!("{byte:02x}"))
        .collect();
    hash.eq_ignore_ascii_case(&latest.sha256)
}

fn download(file: &str) -> Result<Vec<u8>> {
    let releases = std::env::var(RELEASES_VAR).unwrap_or_else(|_| RELEASES.into());
    let agent: ureq::Agent = web_config().timeout_global(Some(TIMEOUT)).build().into();
    let mut response = agent
        .get(format!("{releases}/{file}"))
        .call()
        .map_err(text)?;
    let body = response.body_mut().with_config().limit(MAX_SIZE);
    body.read_to_vec().map_err(text)
}

fn fetch(folder: &Path, latest: &Latest) -> Result<PathBuf> {
    let path = folder.join(INSTALLER);
    let is_there = fs::read(&path).is_ok_and(|bytes| is_right(&bytes, latest));
    if !is_there {
        let bytes = download(INSTALLER)?;
        if !is_right(&bytes, latest) {
            return Err("The installer doesn't match its hash".into());
        }
        fs::create_dir_all(folder).map_err(text)?;
        fs::write(&path, bytes).map_err(text)?;
    }
    Ok(path)
}

/// The version that's ready to install, if there's a newer one.
#[tauri::command(async)]
pub fn find_update(app: AppHandle, ready: State<Ready>) -> Result<Option<String>> {
    let latest: Latest = serde_json::from_slice(&download("latest.json")?).map_err(text)?;
    if !is_newer(&latest.version, env!("CARGO_PKG_VERSION")) {
        return Ok(None);
    }
    let folder = app.path().app_cache_dir().map_err(text)?.join("update");
    let path = fetch(&folder, &latest)?;
    let version = latest.version.clone();
    *ready.0.lock().unwrap_or_else(PoisonError::into_inner) = Some((path, latest));
    Ok(Some(version))
}

#[tauri::command(async)]
pub fn install_update(app: AppHandle, ready: State<Ready>) -> Result<()> {
    let found = ready.0.lock().unwrap_or_else(PoisonError::into_inner);
    let (path, latest) = found.as_ref().ok_or("No update")?;
    if !is_right(&fs::read(path).map_err(text)?, latest) {
        return Err("The installer was changed".into());
    }
    Command::new(path)
        .args(INSTALLER_ARGS)
        .spawn()
        .map_err(text)?;
    app.exit(0);
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn compares_versions() {
        assert!(is_newer("0.2.0", "0.1.9"));
        assert!(is_newer("0.1.10", "0.1.9"));
        for version in ["0.1.9", "0.1.8", "1.0", "", "0.2.0-beta"] {
            assert!(!is_newer(version, "0.1.9"), "{version}");
        }
    }

    #[test]
    fn checks_the_hash() {
        let latest = Latest {
            version: "1.0.0".into(),
            sha256: "BA7816BF8F01CFEA414140DE5DAE2223B00361A396177A9CB410FF61F20015AD".into(),
        };
        assert!(is_right(b"abc", &latest));
        assert!(!is_right(b"abd", &latest));
    }
}
