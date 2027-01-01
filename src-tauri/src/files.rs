//! The saved matches, and models from the website.

use std::fs;
use std::io;
use std::path::{Path, PathBuf};
use std::time::Duration;
use ureq::config::ConfigBuilder;
use ureq::tls::{RootCerts, TlsConfig, TlsProvider};
use ureq::typestate::AgentScope;

pub const SITE: &str = "https://ccstats.vercel.app";
const TIMEOUT: Duration = Duration::from_secs(120);
const MAX_MODEL: u64 = 64 << 20;

/// Like "details/1798347619060.json.gz". Nothing that leaves the folder.
fn is_safe(name: &str) -> bool {
    name.split('/').all(|part| {
        !part.is_empty()
            && !part.starts_with('.')
            && part
                .bytes()
                .all(|c| c.is_ascii_alphanumeric() || b"._-".contains(&c))
    })
}

pub fn path_in(folder: &Path, name: &str) -> io::Result<PathBuf> {
    if is_safe(name) {
        Ok(folder.join(name))
    } else {
        Err(io::Error::other(format!("Bad file name: {name}")))
    }
}

/// Written to another file first, so a crash can't leave half of it.
pub fn save(path: &Path, bytes: &[u8]) -> io::Result<()> {
    if let Some(folder) = path.parent() {
        fs::create_dir_all(folder)?;
    }
    let mut name = path.as_os_str().to_owned();
    name.push(".tmp");
    let temporary = PathBuf::from(name);
    fs::write(&temporary, bytes)?;
    fs::rename(&temporary, path)
}

/// The saved model if it's still the same on the website or can't be reached.
pub fn model(folder: &Path, name: &str) -> Result<Vec<u8>, String> {
    let file = path_in(folder, &format!("{name}.glb")).map_err(|e| e.to_string())?;
    let tag_file = file.with_extension("etag");
    let saved = fs::read(&file).ok();
    let tag = saved
        .as_ref()
        .and_then(|_| fs::read_to_string(&tag_file).ok());
    match download(&format!("{SITE}/{name}.glb"), tag.as_deref()) {
        Ok(Some((bytes, tag))) => {
            // Without the tag it's downloaded again.
            let _ = fs::remove_file(&tag_file);
            save(&file, &bytes)
                .and_then(|()| save(&tag_file, tag.as_bytes()))
                .map_err(|e| e.to_string())?;
            Ok(bytes)
        }
        Ok(None) => saved.ok_or_else(|| "Nothing saved".into()),
        Err(error) => saved.ok_or(error),
    }
}

/// HTTPS as Windows does it, which keeps the app small.
pub fn web_config() -> ConfigBuilder<AgentScope> {
    let tls = TlsConfig::builder()
        .provider(TlsProvider::NativeTls)
        .root_certs(RootCerts::PlatformVerifier)
        .build();
    ureq::Agent::config_builder().tls_config(tls)
}

/// None if it still has the same tag.
fn download(url: &str, tag: Option<&str>) -> Result<Option<(Vec<u8>, String)>, String> {
    let agent: ureq::Agent = web_config().timeout_global(Some(TIMEOUT)).build().into();
    let mut request = agent.get(url);
    if let Some(tag) = tag {
        request = request.header("If-None-Match", tag);
    }
    let mut response = request.call().map_err(|e| e.to_string())?;
    if response.status() == 304 {
        return Ok(None);
    }
    let tag = response
        .headers()
        .get("etag")
        .and_then(|tag| tag.to_str().ok())
        .unwrap_or_default()
        .to_owned();
    let bytes = response
        .body_mut()
        .with_config()
        .limit(MAX_MODEL)
        .read_to_vec()
        .map_err(|e| e.to_string())?;
    if bytes.starts_with(b"glTF") {
        Ok(Some((bytes, tag)))
    } else {
        Err("Not a model".into())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn stays_in_its_folder() {
        assert!(is_safe("details/1798347619060.json.gz"));
        for name in ["", "../a", "a/../b", "/etc", r"a\b", "C:x", "a//b"] {
            assert!(!is_safe(name), "{name}");
        }
    }
}
