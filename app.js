const express = require('express');
const mongoose = require('mongoose');
const path = require('path');
const session = require('express-session'); // 1. Requerimos express-session
require('dotenv').config();

// Importar Rutas
const indexRoutes = require('./routes/index');

const app = express();

// --- Configuración de Middlewares ---
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// --- 2. Configuración de Sesiones ---
// Debe ir antes de las rutas para que estas puedan usar req.session
app.use(session({
    secret: 'pixlvibe-secret-key', 
    resave: false,
    saveUninitialized: true,
    cookie: { secure: false } // Cambiar a true si usas HTTPS en el futuro
}));

// --- 3. Middleware Global para Vistas ---
// Esto permite que 'user' esté disponible en cualquier archivo .ejs sin pasarlo manualmente
app.use((req, res, next) => {
    res.locals.user = req.session.user || null;
    next();
});

// Configurar carpeta de archivos estáticos (CSS, JS cliente)
app.use(express.static(path.join(__dirname, 'public')));

// Configurar motor de plantillas EJS
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// --- Rutas ---
app.use('/', indexRoutes);

// --- Conexión a MongoDB ---
mongoose.connect(process.env.MONGO_URI)
  .then(() => {
    console.log('✅ Conexión exitosa a PixlVibeDB en MongoDB');
  })
  .catch(err => {
    console.error('❌ Error de conexión a la base de datos:', err);
  });

// --- Inicio del Servidor ---
const PORT = process.env.PORT || 3000;
// Escuchamos en 0.0.0.0 para que puedas entrar desde tu teléfono (IP 172.22.31.94)
app.listen(PORT, '0.0.0.0', () => {
    console.log(`🚀 Servidor corriendo en: http://localhost:${PORT}`);
    console.log(`📱 Acceso red local: http://172.22.31.94:${PORT}`);
});