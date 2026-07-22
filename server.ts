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

  // 1. POST Auth Signup
  app.post("/api/auth/signup", (req, res) => {
    const { userId, password, progress } = req.body;
    if (!userId) {
      return res.status(400).json({ success: false, message: "Missing user ID." });
    }
    const db = readDatabase() as any;
    const normalizedId = userId.trim().toLowerCase();

    if (db[normalizedId]) {
      return res.status(400).json({ success: false, message: "USER_EXISTS" });
    }

    db[normalizedId] = {
      ...progress,
      _password: password || "",
      updatedAt: new Date().toISOString()
    };

    writeDatabase(db);
    res.json({ success: true, message: "PROFILE_CREATED", progress: db[normalizedId] });
  });

  // 2. POST Auth Login
  app.post("/api/auth/login", (req, res) => {
    const { userId, password } = req.body;
    if (!userId) {
      return res.status(400).json({ success: false, message: "Missing user ID." });
    }
    const db = readDatabase() as any;
    const normalizedId = userId.trim().toLowerCase();

    if (!db[normalizedId]) {
      return res.status(404).json({ success: false, message: "USER_NOT_FOUND" });
    }

    const userRecord = db[normalizedId];
    // If the account has a password, verify it
    if (userRecord._password && userRecord._password !== (password || "")) {
      return res.status(401).json({ success: false, message: "INVALID_PASSWORD" });
    }

    // If account has no password yet and they provided one, save it to protect the account
    if (!userRecord._password && password) {
      userRecord._password = password;
      writeDatabase(db);
    }

    res.json({ success: true, message: "LOGIN_SUCCESS", progress: userRecord });
  });

  // 3. GET User Progress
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

  // 4. POST User Progress (Auto-save)
  app.post("/api/user-progress/:userId", (req, res) => {
    const { userId } = req.params;
    const progress = req.body;
    const db = readDatabase() as any;
    
    const normalizedId = userId.trim().toLowerCase();
    
    // Preserve existing _password
    const existingPassword = db[normalizedId]?._password || "";
    
    db[normalizedId] = {
      ...db[normalizedId],
      ...progress,
      _password: existingPassword,
      updatedAt: new Date().toISOString()
    };
    
    writeDatabase(db);
    res.json({ success: true, message: "Progress synchronized with server database." });
  });

  // Explicitly serve /public and /dist assets with CORS headers for PWA / Bubblewrap builders
  const publicPath = path.join(process.cwd(), 'public');
  const distPath = path.join(process.cwd(), 'dist');

  const setStaticHeaders = (res: express.Response, filePath: string) => {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET, HEAD, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "*");
    if (filePath.endsWith('.png')) res.setHeader("Content-Type", "image/png");
    if (filePath.endsWith('.jpg') || filePath.endsWith('.jpeg')) res.setHeader("Content-Type", "image/jpeg");
    if (filePath.endsWith('.svg')) res.setHeader("Content-Type", "image/svg+xml");
    if (filePath.endsWith('.json')) res.setHeader("Content-Type", "application/json; charset=utf-8");
  };

  app.use(express.static(publicPath, { maxAge: '1d', setHeaders: setStaticHeaders }));
  app.use(express.static(distPath, { maxAge: '1d', setHeaders: setStaticHeaders }));

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    // SPA Fallback: only serve index.html for non-asset routes
    app.get('*', (req, res, next) => {
      // Don't fall back to index.html for image/json static file requests
      if (req.path.match(/\.(png|jpg|jpeg|svg|ico|webp|json|css|js|woff2?)$/i)) {
        res.status(404).send('Asset not found');
        return;
      }
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on port ${PORT}`);
  });
}

startServer();
