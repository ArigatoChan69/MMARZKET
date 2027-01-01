use regex::Regex;
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ValidationIssue {
    pub severity: String, // "ERROR" | "WARNING"
    pub code: String,
    pub symbol: Option<String>,
    pub message: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ValidationReport {
    pub passed: bool,
    pub checked_at: String,
    pub total_securities: usize,
    pub error_count: usize,
    pub warning_count: usize,
    pub secret_scan_passed: bool,
    pub issues: Vec<ValidationIssue>,
}

const FORBIDDEN_SECRET_PATTERNS: &[(&str, &str)] = &[
    ("GITHUB_TOKEN", r"gh[pousr]_[A-Za-z0-9_]{20,}"),
    ("PRIVATE_KEY", r"-----BEGIN [A-Z ]*PRIVATE KEY-----"),
    ("MOOMOO_TOKEN_FILE", r"token\.json"),
    ("MOOMOO_PRIVATE_API", r"webapi\.moomoo\.com"),
    ("BROKER_ACCOUNT_ID", r#""account_id"\s*:"#),
    ("PRIVATE_RESTRICTION_LEAK", r"PRIVATE_ONLY_RESTRICTED"),
];

/// Scans serialized public export JSON text for accidental secret, token, or restricted broker field leaks.
pub fn scan_public_payload_for_leaks(payload: &str) -> Vec<ValidationIssue> {
    let mut issues = Vec::new();
    for (code, pat) in FORBIDDEN_SECRET_PATTERNS {
        if let Ok(re) = Regex::new(pat) {
            if re.is_match(payload) {
                issues.push(ValidationIssue {
                    severity: "ERROR".into(),
                    code: format!("LEAK_{}", code),
                    symbol: None,
                    message: format!(
                        "Public export blocked: forbidden pattern '{}' detected in public payload.",
                        code
                    ),
                });
            }
        }
    }
    issues
}

pub fn validate_score_bounds(symbol: &str, lt: f64, sw: f64, penalty: f64) -> Vec<ValidationIssue> {
    let mut issues = Vec::new();
    if !(0.0..=100.0).contains(&lt) || !lt.is_finite() {
        issues.push(ValidationIssue {
            severity: "ERROR".into(),
            code: "SCORE_OUT_OF_BOUNDS".into(),
            symbol: Some(symbol.into()),
            message: format!("Long-term score {} out of valid [0, 100] range.", lt),
        });
    }
    if !(0.0..=100.0).contains(&sw) || !sw.is_finite() {
        issues.push(ValidationIssue {
            severity: "ERROR".into(),
            code: "SCORE_OUT_OF_BOUNDS".into(),
            symbol: Some(symbol.into()),
            message: format!("Swing score {} out of valid [0, 100] range.", sw),
        });
    }
    if !(0.0..=40.0).contains(&penalty) || !penalty.is_finite() {
        issues.push(ValidationIssue {
            severity: "ERROR".into(),
            code: "PENALTY_OUT_OF_BOUNDS".into(),
            symbol: Some(symbol.into()),
            message: format!("Risk penalty {} exceeds ordinary cap [0, 40].", penalty),
        });
    }
    issues
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn secret_scanner_blocks_tokens_and_private_markers() {
        let bad = r#"{"url":"https://webapi.moomoo.com/v1","tok":"gho_12345678901234567890123456"}"#;
        let issues = scan_public_payload_for_leaks(bad);
        assert!(issues.len() >= 2);
        assert!(issues.iter().all(|i| i.severity == "ERROR"));
    }

    #[test]
    fn clean_public_payload_passes_scanner() {
        let clean = r#"{"source":"SEC EDGAR","data_class":"PUBLIC_DOMAIN_SEC_EDGAR"}"#;
        assert!(scan_public_payload_for_leaks(clean).is_empty());
    }

    #[test]
    fn validates_score_bounds() {
        assert!(validate_score_bounds("AAPL", 85.0, 82.0, 5.0).is_empty());
        assert!(!validate_score_bounds("BAD", 105.0, -2.0, 50.0).is_empty());
    }
}
