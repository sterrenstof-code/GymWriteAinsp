use std::fs;

use tauri::Manager;
use tauri_plugin_sql::{Migration, MigrationKind};

/// Schema versions, oldest first. Never edit one that has shipped: add a new file.
fn migrations() -> Vec<Migration> {
    vec![Migration {
        version: 1,
        description: "initial",
        sql: include_str!("../migrations/0001_initial.sql"),
        kind: MigrationKind::Up,
    }, Migration {
        version: 2,
        description: "gym_plan",
        sql: include_str!("../migrations/0002_gym_plan.sql"),
        kind: MigrationKind::Up,
    }]
}

pub fn run() {
    tauri::Builder::default()
        .plugin(
            tauri_plugin_sql::Builder::default()
                .add_migrations("sqlite:gymwriteainsp.db", migrations())
                .build(),
        )
        .setup(|app| {
            let media = app.path().app_data_dir()?.join("media");
            for folder in ["exercises", "boards", "tracks"] {
                fs::create_dir_all(media.join(folder))?;
            }
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running GymWriteAinsp");
}
