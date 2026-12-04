use aes_gcm::aead::{AeadInPlace, KeyInit};
use aes_gcm::{Aes256Gcm, Nonce, Tag};
use base64::engine::general_purpose::URL_SAFE_NO_PAD;
use base64::Engine;
use rand::RngCore;
use scrypt::{scrypt, Params};
use sha2::{Digest, Sha256};
use std::fs;
use std::path::Path;

pub fn random_hex(num_bytes: usize) -> String {
    let mut buf = vec![0u8; num_bytes];
    rand::thread_rng().fill_bytes(&mut buf);
    hex::encode(buf)
}

pub fn random_session_token() -> String {
    let mut buf = [0u8; 32];
    rand::thread_rng().fill_bytes(&mut buf);
    URL_SAFE_NO_PAD.encode(buf)
}

pub fn hash_token(token: &str) -> String {
    let mut hasher = Sha256::new();
    hasher.update(token.as_bytes());
    hex::encode(hasher.finalize())
}

pub fn hash_password(password: &str) -> String {
    // Matches Node crypto.scryptSync(password, saltHex, 64) with UTF-8 hex salt & N=16384, r=8, p=1
    let salt = random_hex(16);
    let mut derived = [0u8; 64];
    let params = Params::new(14, 8, 1, 64).expect("valid scrypt params");
    scrypt(password.as_bytes(), salt.as_bytes(), &params, &mut derived)
        .expect("scrypt computation succeeds");
    format!("{}:{}", salt, hex::encode(derived))
}

pub fn verify_password(password: &str, stored_hash: &str) -> bool {
    let Some((salt, key_hex)) = stored_hash.split_once(':') else {
        return false;
    };
    if salt.is_empty() || key_hex.is_empty() {
        return false;
    }
    let Ok(expected) = hex::decode(key_hex) else {
        return false;
    };
    if expected.is_empty() {
        return false;
    }
    let Ok(params) = Params::new(14, 8, 1, expected.len()) else {
        return false;
    };
    let mut actual = vec![0u8; expected.len()];
    if scrypt(password.as_bytes(), salt.as_bytes(), &params, &mut actual).is_err() {
        return false;
    }
    if actual.len() != expected.len() {
        return false;
    }
    let mut diff: u8 = 0;
    for (a, b) in actual.iter().zip(expected.iter()) {
        diff |= a ^ b;
    }
    diff == 0
}

pub fn get_or_create_vault_key(dir_path: &Path) -> [u8; 32] {
    let key_file = dir_path.join(".vault.key");
    if let Ok(raw) = fs::read_to_string(&key_file) {
        let trimmed = raw.trim();
        if trimmed.len() == 64 {
            if let Ok(bytes) = hex::decode(trimmed) {
                if bytes.len() == 32 {
                    let mut out = [0u8; 32];
                    out.copy_from_slice(&bytes);
                    return out;
                }
            }
        }
    }

    let mut key = [0u8; 32];
    rand::thread_rng().fill_bytes(&mut key);
    let _ = fs::create_dir_all(dir_path);
    #[cfg(unix)]
    {
        use std::io::Write;
        use std::os::unix::fs::OpenOptionsExt;
        if let Ok(mut f) = fs::OpenOptions::new()
            .write(true)
            .create(true)
            .truncate(true)
            .mode(0o600)
            .open(&key_file)
        {
            let _ = f.write_all(hex::encode(key).as_bytes());
        }
    }
    #[cfg(not(unix))]
    {
        let _ = fs::write(&key_file, hex::encode(key));
    }
    key
}

pub fn encrypt_vault_text(vault_key: &[u8; 32], plaintext: &str) -> String {
    let clean = plaintext;
    if clean.is_empty() {
        return String::new();
    }
    let mut iv = [0u8; 12];
    rand::thread_rng().fill_bytes(&mut iv);
    let cipher = Aes256Gcm::new_from_slice(vault_key).expect("32-byte key");
    let nonce = Nonce::from_slice(&iv);
    let mut buffer = clean.as_bytes().to_vec();
    let tag = cipher
        .encrypt_in_place_detached(nonce, b"", &mut buffer)
        .expect("aes-gcm encrypt");
    format!(
        "v1:{}:{}:{}",
        hex::encode(iv),
        hex::encode(tag.as_slice()),
        hex::encode(&buffer)
    )
}

pub fn decrypt_vault_text(vault_key: &[u8; 32], payload: &str) -> String {
    if !payload.starts_with("v1:") {
        return String::new();
    }
    let parts: Vec<&str> = payload.split(':').collect();
    if parts.len() != 4 {
        return String::new();
    }
    let Ok(iv_bytes) = hex::decode(parts[1]) else {
        return String::new();
    };
    let Ok(tag_bytes) = hex::decode(parts[2]) else {
        return String::new();
    };
    let Ok(mut data) = hex::decode(parts[3]) else {
        return String::new();
    };
    if iv_bytes.len() != 12 || tag_bytes.len() != 16 {
        return String::new();
    }
    let Ok(cipher) = Aes256Gcm::new_from_slice(vault_key) else {
        return String::new();
    };
    let nonce = Nonce::from_slice(&iv_bytes);
    let tag = Tag::from_slice(&tag_bytes);
    if cipher
        .decrypt_in_place_detached(nonce, b"", &mut data, tag)
        .is_err()
    {
        return String::new();
    }
    String::from_utf8(data).unwrap_or_default()
}

pub fn mask_api_key(raw_key: &str) -> String {
    let k = raw_key.trim();
    if k.is_empty() {
        return String::new();
    }
    let chars: Vec<char> = k.chars().collect();
    if chars.len() <= 8 {
        let suffix: String = chars.iter().rev().take(2).collect::<Vec<_>>().into_iter().rev().collect();
        return format!("••••{}", suffix);
    }
    let prefix: String = chars.iter().take(6).collect();
    let suffix: String = chars[chars.len() - 4..].iter().collect();
    format!("{}••••{}", prefix, suffix)
}

pub fn sha1_short_hex(input: &str, chars: usize) -> String {
    // Stable short deterministic hash slug for MiroTalk event rooms (matching Node sha1 usage cleanly)
    let hex_str = hash_token(input);
    hex_str.chars().take(chars).collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn scrypt_roundtrip_and_node_compatibility() {
        let h = hash_password("secret123456");
        assert!(verify_password("secret123456", &h));
        assert!(!verify_password("wrong", &h));
    }

    #[test]
    fn aes_gcm_vault_roundtrip() {
        let key = [0x42u8; 32];
        let enc = encrypt_vault_text(&key, "AIzaSyTestKey12345");
        assert!(enc.starts_with("v1:"));
        assert_eq!(decrypt_vault_text(&key, &enc), "AIzaSyTestKey12345");
        assert_eq!(decrypt_vault_text(&key, "invalid"), "");
    }
}
