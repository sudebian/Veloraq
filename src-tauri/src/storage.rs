use rusqlite::{params, Connection};
use std::{io::Write, path::Path};
pub const MAX_BYTES: usize = 8_000_000;

pub fn open(path: &Path) -> Result<Connection, String> {
    let db = Connection::open(path).map_err(|_| "Could not open local database")?;
    let version: i64 = db
        .query_row("PRAGMA user_version", [], |row| row.get(0))
        .map_err(|_| "Could not read database version")?;
    if version > 1 {
        return Err("This database belongs to a newer version of Veloraq".into());
    }
    db.execute_batch("PRAGMA journal_mode=WAL; PRAGMA secure_delete=ON; PRAGMA user_version=1; CREATE TABLE IF NOT EXISTS app_state (id INTEGER PRIMARY KEY CHECK (id=1), json TEXT NOT NULL);").map_err(|_| "Could not initialize local database")?;
    Ok(db)
}
pub fn save(db: &Connection, json: &str) -> Result<(), String> {
    if json.len() > MAX_BYTES {
        return Err("Local data size limit exceeded".into());
    }
    let value: serde_json::Value = serde_json::from_str(json).map_err(|_| "Invalid state JSON")?;
    if value.get("version").and_then(|v| v.as_u64()) != Some(1) {
        return Err("Unsupported state version".into());
    }
    db.execute("INSERT INTO app_state(id,json) VALUES(1,?1) ON CONFLICT(id) DO UPDATE SET json=excluded.json", params![json]).map_err(|_| "Could not save local data")?;
    Ok(())
}
pub fn load(db: &Connection) -> Result<Option<String>, String> {
    use rusqlite::OptionalExtension;
    db.query_row("SELECT json FROM app_state WHERE id=1", [], |row| {
        row.get(0)
    })
    .optional()
    .map_err(|_| "Could not read local data".into())
}
pub fn clear(db: &Connection) -> Result<(), String> {
    db.execute_batch("DELETE FROM app_state; PRAGMA wal_checkpoint(TRUNCATE); VACUUM;")
        .map_err(|_| "Could not clear local data".into())
}
/// The caller must obtain this path from an OS save dialog, never renderer input.
pub fn write_new(path: &Path, contents: &[u8]) -> Result<(), String> {
    if contents.len() > MAX_BYTES {
        return Err("Output size limit exceeded".into());
    }
    let parent = path
        .parent()
        .ok_or("Choose a valid destination directory")?;
    let mut file = tempfile::Builder::new()
        .prefix(".veloraq-")
        .tempfile_in(parent)
        .map_err(|_| "Could not create result in that directory")?;
    file.write_all(contents)
        .and_then(|_| file.as_file().sync_all())
        .map_err(|_| "Could not save result")?;
    file.persist_noclobber(path)
        .map_err(|_| "Choose a new file name: existing files are never overwritten")?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn state_roundtrip_and_clear() {
        let db = open(Path::new(":memory:")).unwrap();
        assert!(load(&db).unwrap().is_none());
        save(&db, r#"{"version":1,"settings":{}}"#).unwrap();
        assert!(load(&db).unwrap().unwrap().contains("settings"));
        assert!(save(&db, r#"{"version":2}"#).is_err());
        assert!(save(&db, "not json").is_err());
        clear(&db).unwrap();
        assert!(load(&db).unwrap().is_none());
    }
    #[test]
    fn never_overwrites_existing_files() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("result.txt");
        write_new(&path, b"first").unwrap();
        assert!(write_new(&path, b"second").is_err());
        assert_eq!(std::fs::read(path).unwrap(), b"first");
    }
    #[test]
    fn oversized_data_rejected_before_file_creation() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("result.txt");
        assert!(write_new(&path, &vec![0; MAX_BYTES + 1]).is_err());
        assert!(!path.exists());
    }
    #[test]
    fn newer_database_version_is_not_downgraded() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("future.db");
        let db = Connection::open(&path).unwrap();
        db.execute_batch("PRAGMA user_version=2;").unwrap();
        drop(db);
        assert!(open(&path).is_err());
        let db = Connection::open(&path).unwrap();
        let version: i64 = db
            .query_row("PRAGMA user_version", [], |row| row.get(0))
            .unwrap();
        assert_eq!(version, 2);
    }
    #[test]
    fn failed_save_does_not_leave_partial_target_or_temporary_file() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("original.txt");
        std::fs::write(&path, b"original").unwrap();
        assert!(write_new(&path, b"replacement").is_err());
        assert_eq!(std::fs::read_dir(dir.path()).unwrap().count(), 1);
        assert_eq!(std::fs::read(&path).unwrap(), b"original");
    }
}
