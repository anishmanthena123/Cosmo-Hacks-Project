PRAGMA foreign_keys=ON;
PRAGMA journal_mode=WAL;
CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY,email TEXT UNIQUE NOT NULL,password TEXT NOT NULL,profile TEXT NOT NULL CHECK(json_valid(profile)));
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,owner TEXT REFERENCES users ON DELETE CASCADE,expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS videos(id TEXT PRIMARY KEY,owner TEXT REFERENCES users ON DELETE CASCADE,name TEXT,team TEXT,game TEXT,own INTEGER,hash TEXT,status TEXT,progress INTEGER,duration REAL,fps REAL,width INTEGER,height INTEGER,UNIQUE(owner,hash),UNIQUE(owner,id));
CREATE TABLE IF NOT EXISTS items(id TEXT PRIMARY KEY,owner TEXT REFERENCES users ON DELETE CASCADE,video TEXT,kind TEXT CHECK(kind IN ('event','note','player','card','chat','evaluation')),body TEXT CHECK(json_valid(body)),FOREIGN KEY(owner,video) REFERENCES videos(owner,id) ON DELETE CASCADE, UNIQUE(owner,id));
CREATE INDEX IF NOT EXISTS library ON items(owner,kind,video);
CREATE TABLE IF NOT EXISTS attempts(owner TEXT,item TEXT,mode TEXT,correct INTEGER CHECK(correct in(0,1)),rating TEXT,time INTEGER,FOREIGN KEY(owner,item) REFERENCES items(owner,id) ON DELETE CASCADE);
CREATE INDEX IF NOT EXISTS history ON attempts(owner,item,time);
