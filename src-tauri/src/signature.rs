use base64::Engine;
use ed25519_dalek::pkcs8::DecodePublicKey;
use ed25519_dalek::{Signature, Verifier, VerifyingKey};
use pem::parse;

#[tauri::command]
pub(crate) fn verify_signature(body: String, signature: String, public_key: String) -> bool {
    let Ok(pubkey_pem_bytes) = base64::engine::general_purpose::STANDARD.decode(public_key) else {
        return false;
    };
    let Ok(sig_bytes) = base64::engine::general_purpose::STANDARD.decode(signature) else {
        return false;
    };
    let Ok(pubkey_pem) = String::from_utf8(pubkey_pem_bytes) else {
        return false;
    };
    let Ok(parsed) = parse(pubkey_pem) else {
        return false;
    };
    let Ok(pubkey) = VerifyingKey::from_public_key_der(&parsed.contents()) else {
        return false;
    };
    let Ok(sig) = Signature::from_slice(&sig_bytes) else {
        return false;
    };
    pubkey.verify(body.as_bytes(), &sig).is_ok()
}
