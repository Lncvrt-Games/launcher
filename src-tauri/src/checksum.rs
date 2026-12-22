use md5::Md5;
use sha1::Sha1;
use sha2::{Digest, Sha224, Sha256, Sha384, Sha512};
use std::io;
use std::path::Path;
use tokio::io::AsyncReadExt;

async fn digest_file<D: Digest>(path: &Path) -> io::Result<String> {
    let mut file = tokio::fs::File::open(path).await?;
    let mut hasher = D::new();
    let mut buffer = [0u8; 8192];
    loop {
        let bytes_read = file.read(&mut buffer).await?;
        if bytes_read == 0 {
            break;
        }
        hasher.update(&buffer[..bytes_read]);
    }
    Ok(hex::encode(hasher.finalize()))
}

pub fn is_supported_hash(expected: &str) -> bool {
    let Some((kind, value)) = expected.split_once(':') else {
        return false;
    };
    !value.is_empty()
        && matches!(
            kind.to_ascii_lowercase().as_str(),
            "md5" | "sha1" | "sha224" | "sha256" | "sha384" | "sha512"
        )
}

pub async fn verify_checksum(path: &Path, expected: &str) -> io::Result<bool> {
    let Some((kind, expected_hash)) = expected.split_once(':') else {
        return Ok(false);
    };
    if expected_hash.is_empty() {
        return Ok(false);
    }

    let actual = match kind.to_ascii_lowercase().as_str() {
        "md5" => digest_file::<Md5>(path).await?,
        "sha1" => digest_file::<Sha1>(path).await?,
        "sha224" => digest_file::<Sha224>(path).await?,
        "sha256" => digest_file::<Sha256>(path).await?,
        "sha384" => digest_file::<Sha384>(path).await?,
        "sha512" => digest_file::<Sha512>(path).await?,
        _ => return Ok(false),
    };

    Ok(actual.eq_ignore_ascii_case(expected_hash))
}
