use std::fs::{self, File, create_dir_all};
use std::io::{BufReader, BufWriter, Read, Write, copy};
use std::path::{Component, Path, PathBuf};
use zip::ZipArchive;
use zip::result::ZipError;

#[cfg(unix)]
use std::os::unix::fs::PermissionsExt;

pub(crate) fn err_str<E: std::fmt::Display>(e: E) -> String {
    e.to_string()
}

pub(crate) fn is_safe_relative(path: &Path) -> bool {
    path.components()
        .all(|c| matches!(c, Component::Normal(_) | Component::CurDir))
}

fn should_skip(name: &str) -> bool {
    name.starts_with("__MACOSX/")
        || name == "__MACOSX"
        || name.ends_with("/.DS_Store")
        || name.ends_with(".DS_Store")
}

#[derive(Clone, Copy, PartialEq, Eq)]
enum ArchiveKind {
    Zip,
    Rar,
    SevenZ,
    Tar,
    Gzip,
    Bzip2,
    Xz,
    Zstd,
    Executable,
    Unknown,
}

fn classify(h: &[u8]) -> ArchiveKind {
    if h.starts_with(b"PK\x03\x04") || h.starts_with(b"PK\x05\x06") || h.starts_with(b"PK\x07\x08")
    {
        ArchiveKind::Zip
    } else if h.starts_with(b"Rar!\x1A\x07") {
        ArchiveKind::Rar
    } else if h.starts_with(&[0x37, 0x7A, 0xBC, 0xAF, 0x27, 0x1C]) {
        ArchiveKind::SevenZ
    } else if h.get(257..262) == Some(b"ustar".as_slice()) {
        ArchiveKind::Tar
    } else if h.starts_with(&[0x1F, 0x8B]) {
        ArchiveKind::Gzip
    } else if h.starts_with(b"BZh") {
        ArchiveKind::Bzip2
    } else if h.starts_with(&[0xFD, b'7', b'z', b'X', b'Z', 0x00]) {
        ArchiveKind::Xz
    } else if h.starts_with(&[0x28, 0xB5, 0x2F, 0xFD]) {
        ArchiveKind::Zstd
    } else if h.starts_with(b"\x7FELF")
        || h.starts_with(b"MZ")
        || h.starts_with(&[0xFE, 0xED, 0xFA, 0xCE])
        || h.starts_with(&[0xFE, 0xED, 0xFA, 0xCF])
        || h.starts_with(&[0xCE, 0xFA, 0xED, 0xFE])
        || h.starts_with(&[0xCF, 0xFA, 0xED, 0xFE])
        || h.starts_with(&[0xCA, 0xFE, 0xBA, 0xBE])
    {
        ArchiveKind::Executable
    } else {
        ArchiveKind::Unknown
    }
}

fn detect_archive(path: &Path) -> std::io::Result<ArchiveKind> {
    let mut file = File::open(path)?;
    let mut head = [0u8; 300];
    let mut n = 0;
    while n < head.len() {
        let read = file.read(&mut head[n..])?;
        if read == 0 {
            break;
        }
        n += read;
    }
    Ok(classify(&head[..n]))
}

fn strip_compression_ext(name: &str) -> Option<String> {
    let lower = name.to_ascii_lowercase();
    [".gz", ".bz2", ".xz", ".zst"]
        .into_iter()
        .find(|ext| lower.ends_with(ext))
        .map(|ext| name[..name.len() - ext.len()].to_string())
}

fn decompress_stream(kind: ArchiveKind, src: &Path, dst: &Path) -> Result<(), String> {
    let mut input = BufReader::new(File::open(src).map_err(err_str)?);
    let mut output = BufWriter::new(File::create(dst).map_err(err_str)?);
    match kind {
        ArchiveKind::Gzip => {
            copy(&mut flate2::read::GzDecoder::new(input), &mut output).map_err(err_str)?;
        }
        ArchiveKind::Bzip2 => {
            copy(&mut bzip2::read::BzDecoder::new(input), &mut output).map_err(err_str)?;
        }
        ArchiveKind::Xz => {
            lzma_rs::xz_decompress(&mut input, &mut output).map_err(err_str)?;
        }
        ArchiveKind::Zstd => {
            let mut decoder = zstd::stream::read::Decoder::with_buffer(input).map_err(err_str)?;
            copy(&mut decoder, &mut output).map_err(err_str)?;
        }
        _ => return Err("Unsupported compression".into()),
    }
    output.flush().map_err(err_str)
}

#[cfg(unix)]
fn set_mode(path: &Path, mode: u32) -> Result<(), String> {
    fs::set_permissions(path, fs::Permissions::from_mode(mode)).map_err(err_str)
}

fn extract_zip(
    archive: &Path,
    out_dir: &Path,
    progress: &dyn Fn(usize, usize),
) -> Result<(), String> {
    let file = File::open(archive).map_err(err_str)?;
    let mut zip = ZipArchive::new(BufReader::new(file)).map_err(err_str)?;
    let total = zip.len();

    for i in 0..total {
        let mut entry = zip.by_index(i).map_err(err_str)?;
        let entry_name = entry.name().map_err(err_str)?.to_string();

        if should_skip(&entry_name) {
            continue;
        }
        if !is_safe_relative(Path::new(&entry_name)) {
            return Err(ZipError::InvalidArchive("Path traversal detected".into()).to_string());
        }

        let outpath = out_dir.join(&entry_name);

        if entry.is_dir() {
            create_dir_all(&outpath).map_err(err_str)?;
        } else {
            if let Some(parent) = outpath.parent() {
                create_dir_all(parent).map_err(err_str)?;
            }
            let mut outfile = File::create(&outpath).map_err(err_str)?;
            copy(&mut entry, &mut outfile).map_err(err_str)?;
        }

        #[cfg(unix)]
        if let Some(mode) = entry.unix_mode() {
            set_mode(&outpath, mode)?;
        }

        progress(i + 1, total);
    }
    Ok(())
}

fn extract_tar(archive: &Path, out_dir: &Path) -> Result<(), String> {
    let file = File::open(archive).map_err(err_str)?;
    let mut tar = tar::Archive::new(BufReader::new(file));
    for entry in tar.entries().map_err(err_str)? {
        let mut entry = entry.map_err(err_str)?;
        let path = entry.path().map_err(err_str)?.into_owned();
        if !is_safe_relative(&path) {
            return Err("Path traversal detected".into());
        }
        if should_skip(&path.to_string_lossy()) {
            continue;
        }
        if !entry.unpack_in(out_dir).map_err(err_str)? {
            return Err("Path traversal detected".into());
        }
    }
    Ok(())
}

fn extract_rar(archive: &Path, out_dir: &Path) -> Result<(), String> {
    let mut open = unrar::Archive::new(archive)
        .open_for_processing()
        .map_err(err_str)?;
    while let Some(header) = open.read_header().map_err(err_str)? {
        let entry_path = header.entry().filename.clone();
        if !is_safe_relative(&entry_path) {
            return Err("Path traversal detected".into());
        }
        open = if should_skip(&entry_path.to_string_lossy()) {
            header.skip()
        } else {
            header.extract_with_base(out_dir)
        }
        .map_err(err_str)?;
    }
    Ok(())
}

pub(crate) fn extract_archive(
    archive: &Path,
    out_dir: &Path,
    raw_name: Option<&str>,
    depth: u8,
    progress: &dyn Fn(usize, usize),
) -> Result<(), String> {
    if depth > 3 {
        return Err("Archive nested too deeply".into());
    }
    create_dir_all(out_dir).map_err(err_str)?;

    match detect_archive(archive).map_err(err_str)? {
        ArchiveKind::Zip => extract_zip(archive, out_dir, progress),
        ArchiveKind::Tar => extract_tar(archive, out_dir),
        ArchiveKind::Rar => extract_rar(archive, out_dir),
        ArchiveKind::SevenZ => sevenz_rust2::decompress_file(archive, out_dir).map_err(err_str),
        kind @ (ArchiveKind::Gzip | ArchiveKind::Bzip2 | ArchiveKind::Xz | ArchiveKind::Zstd) => {
            let mut inner = archive.as_os_str().to_owned();
            inner.push(format!(".d{}", depth));
            let inner = PathBuf::from(inner);

            let inner_name = raw_name.and_then(strip_compression_ext);
            let result = decompress_stream(kind, archive, &inner).and_then(|_| {
                extract_archive(&inner, out_dir, inner_name.as_deref(), depth + 1, progress)
            });
            let _ = fs::remove_file(&inner);
            result
        }
        ArchiveKind::Executable => {
            let fname = match raw_name {
                Some(n) if !n.is_empty() && is_safe_relative(Path::new(n)) => n,
                _ => return Err("Missing file name for executable".into()),
            };
            let dst = out_dir.join(fname);
            fs::copy(archive, &dst).map_err(err_str)?;
            #[cfg(unix)]
            set_mode(&dst, 0o755)?;
            progress(1, 1);
            Ok(())
        }
        ArchiveKind::Unknown => {
            let fname = match raw_name {
                Some(n) if depth > 0 && is_safe_relative(Path::new(n)) => n,
                _ => return Err("Unsupported archive format".into()),
            };
            fs::copy(archive, out_dir.join(fname))
                .map(|_| ())
                .map_err(err_str)
        }
    }
}
