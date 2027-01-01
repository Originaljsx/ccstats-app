//! The website's API, for uploads.

use crate::files::{web_config, SITE};
use serde::{Deserialize, Serialize};
use std::time::Duration;
use ureq::http::Request;

const TIMEOUT: Duration = Duration::from_secs(60);
const PATHS: [&str; 4] = ["register", "me", "characters", "matches"];

#[derive(Deserialize)]
pub struct Call {
    method: String,
    path: String,
    token: Option<String>,
    body: Option<String>,
}

#[derive(Default, Serialize)]
pub struct Answer {
    /// 0 if it can't be reached.
    status: u16,
    text: String,
}

fn send(call: Call) -> Result<Answer, ureq::Error> {
    let agent: ureq::Agent = web_config()
        .timeout_global(Some(TIMEOUT))
        .http_status_as_error(false)
        // The token is only for the website.
        .max_redirects(0)
        .user_agent("ccstats-app")
        .build()
        .into();
    let mut request = Request::builder()
        .method(call.method.as_str())
        .uri(format!("{SITE}/api/v1/{}", call.path))
        .header("Content-Type", "application/json");
    if let Some(token) = call.token {
        request = request.header("Authorization", format!("Bearer {token}"));
    }
    let mut response = match call.body {
        Some(body) => agent.run(request.body(body)?)?,
        None => agent.run(request.body(())?)?,
    };
    Ok(Answer {
        status: response.status().as_u16(),
        text: response.body_mut().read_to_string()?,
    })
}

#[tauri::command(async)]
pub fn call_site(request: Call) -> Result<Answer, String> {
    if !PATHS.contains(&request.path.as_str()) {
        return Err(format!("Not a path of the website: {}", request.path));
    }
    Ok(send(request).unwrap_or_else(|error| {
        eprintln!("Website: {error}");
        Answer::default()
    }))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    #[ignore = "needs the website"]
    fn reaches_the_website() {
        let answer = call_site(Call {
            method: "GET".into(),
            path: "me".into(),
            token: None,
            body: None,
        });
        assert!(matches!(answer, Ok(Answer { status: 401, .. })));
    }
}
