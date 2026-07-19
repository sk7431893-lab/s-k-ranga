import express from "express";
import path from "path";
import fs from "fs";
import { createServer as createViteServer } from "vite";

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Use JSON middleware for requests
  app.use(express.json());

  // Enable CORS for mobile APK/WebView requests
  app.use((req, res, next) => {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
    if (req.method === "OPTIONS") {
      res.sendStatus(200);
      return;
    }
    next();
  });

  // Database setup
  const DATA_DIR = path.join(process.cwd(), 'data');
  const DB_PATH = path.join(DATA_DIR, 'users.json');

  // Ensure data directory exists
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }

  // Helper to read DB
  const readDatabase = () => {
    if (!fs.existsSync(DB_PATH)) {
      return {};
    }
    try {
      const content = fs.readFileSync(DB_PATH, 'utf-8');
      return JSON.parse(content || '{}');
    } catch (e) {
      console.error("Database read failed, resetting database:", e);
      return {};
    }
  };

  // Helper to write DB
  const writeDatabase = (data: any) => {
    try {
      fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2), 'utf-8');
    } catch (e) {
      console.error("Database write failed:", e);
    }
  };

  // 1. GET User Progress
  app.get("/api/user-progress/:userId", (req, res) => {
    const { userId } = req.params;
    const db = readDatabase() as any;
    
    const normalizedId = userId.trim().toLowerCase();
    
    if (db[normalizedId]) {
      res.json({ exists: true, progress: db[normalizedId] });
    } else {
      res.json({ exists: false });
    }
  });

  // 2. POST User Progress
  app.post("/api/user-progress/:userId", (req, res) => {
    const { userId } = req.params;
    const progress = req.body;
    const db = readDatabase() as any;
    
    const normalizedId = userId.trim().toLowerCase();
    
    db[normalizedId] = {
      ...db[normalizedId],
      ...progress,
      updatedAt: new Date().toISOString()
    };
    
    writeDatabase(db);
    res.json({ success: true, message: "Progress synchronized with server database." });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on port ${PORT}`);
  });
}

startServer();
