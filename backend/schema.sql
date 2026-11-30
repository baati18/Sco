CREATE DATABASE IF NOT EXISTS scorehub;
USE scorehub;

CREATE TABLE IF NOT EXISTS leagues (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  country VARCHAR(100) DEFAULT ''
);

CREATE TABLE IF NOT EXISTS teams (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  logo VARCHAR(255) DEFAULT '⚽',
  league_id INT,
  FOREIGN KEY (league_id) REFERENCES leagues(id)
);

CREATE TABLE IF NOT EXISTS matches (
  id INT AUTO_INCREMENT PRIMARY KEY,
  league_id INT NOT NULL,
  home_team_id INT NOT NULL,
  away_team_id INT NOT NULL,
  home_score INT DEFAULT 0,
  away_score INT DEFAULT 0,
  status VARCHAR(20) DEFAULT 'NS',
  match_date DATETIME,
  minute INT DEFAULT 0,
  seconds INT DEFAULT 0,
  running TINYINT DEFAULT 0,
  FOREIGN KEY (league_id) REFERENCES leagues(id),
  FOREIGN KEY (home_team_id) REFERENCES teams(id),
  FOREIGN KEY (away_team_id) REFERENCES teams(id)
);

CREATE TABLE IF NOT EXISTS match_stats (
  id INT AUTO_INCREMENT PRIMARY KEY,
  match_id INT UNIQUE NOT NULL,
  home_shots INT DEFAULT 0, away_shots INT DEFAULT 0,
  home_corners INT DEFAULT 0, away_corners INT DEFAULT 0,
  home_fouls INT DEFAULT 0, away_fouls INT DEFAULT 0,
  home_yellow INT DEFAULT 0, away_yellow INT DEFAULT 0,
  home_red INT DEFAULT 0, away_red INT DEFAULT 0,
  home_shots_on INT DEFAULT 0, away_shots_on INT DEFAULT 0,
  home_shots_off INT DEFAULT 0, away_shots_off INT DEFAULT 0,
  home_offsides INT DEFAULT 0, away_offsides INT DEFAULT 0,
  home_big_chances INT DEFAULT 0, away_big_chances INT DEFAULT 0,
  home_xg DECIMAL(5,2) DEFAULT 0, away_xg DECIMAL(5,2) DEFAULT 0,
  FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS match_events (
  id INT AUTO_INCREMENT PRIMARY KEY,
  match_id INT NOT NULL,
  team_id INT NOT NULL,
  event_type VARCHAR(30) NOT NULL,
  player_name VARCHAR(100) DEFAULT '',
  minute INT DEFAULT 0,
  seconds INT DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE,
  FOREIGN KEY (team_id) REFERENCES teams(id)
);

CREATE TABLE IF NOT EXISTS match_lineups (
  id INT AUTO_INCREMENT PRIMARY KEY,
  match_id INT NOT NULL,
  team_id INT NOT NULL,
  player_name VARCHAR(100) NOT NULL,
  shirt_number INT DEFAULT 0,
  is_starter TINYINT(1) DEFAULT 1,
  FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE,
  FOREIGN KEY (team_id) REFERENCES teams(id)
);
