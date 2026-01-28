const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const PDFDocument = require('pdfkit'); // Reporteador (Punto 3)
const Vibe = require('../models/Vibe');
const User = require('../models/User');

// --- 1. CONFIGURACIÓN DE MULTER ---
const storage = multer.diskStorage({
    destination: 'public/uploads/',
    filename: (req, file, cb) => {
        cb(null, Date.now() + path.extname(file.originalname)); 
    }
});
const upload = multer({ storage: storage });

// --- 2. MIDDLEWARES Y UTILIDADES ---
const isAuthenticated = (req, res, next) => {
    if (req.session.user) return next();
    res.redirect('/'); 
};

/**
 * Algoritmo de validación de cédula ecuatoriana (Punto 9)
 */
function validarCedula(cedula) {
    if (cedula.length !== 10) return false;
    
    let region = parseInt(cedula.substring(0, 2));
    if (region < 1 || region > 24) return false;

    let ultimoDigito = parseInt(cedula.substring(9, 10));
    let pares = parseInt(cedula.substring(1, 2)) + parseInt(cedula.substring(3, 4)) + parseInt(cedula.substring(5, 6)) + parseInt(cedula.substring(7, 8));
    
    let impares = 0;
    for (let i = 0; i < 9; i += 2) {
        let res = parseInt(cedula.substring(i, i + 1)) * 2;
        if (res > 9) res -= 9;
        impares += res;
    }

    let sumaTotal = pares + impares;
    let decenaSuperior = (Math.ceil(sumaTotal / 10) * 10);
    let digitoValidador = decenaSuperior - sumaTotal;
    
    if (digitoValidador === 10) digitoValidador = 0;
    
    return digitoValidador === ultimoDigito;
}

// --- 3. RUTAS DE NAVEGACIÓN (GET) ---

router.get('/', (req, res) => {
    res.render('landing', { user: req.session.user });
});

router.get('/explorar', async (req, res) => {
    try {
        const vibes = await Vibe.find().populate('user_id');
        res.render('index', { vibes, user: req.session.user });
    } catch (err) {
        res.status(500).send("Error: " + err.message);
    }
});

router.get('/registro', (req, res) => {
    res.render('registro', { user: req.session.user });
});

router.get('/nuevo', isAuthenticated, (req, res) => {
    res.render('subir', { user: req.session.user });
});

// --- 4. RUTA DE REPORTE DINÁMICO (Punto 3 - Generado con PDFKit) ---
router.get('/descargar-reporte', async (req, res) => {
    try {
        const vibes = await Vibe.find().populate('user_id');
        const doc = new PDFDocument({ margin: 50 });
        
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', 'attachment; filename=Reporte_BaseDatos_Vibes.pdf');
        
        doc.pipe(res);

        // Cabecera del Reporte
        doc.fontSize(20).fillColor('#6f42c1').text('PIXLVIBEDB - REPORTE DE DATOS', { align: 'center' });
        doc.fontSize(10).fillColor('black').text(`Fecha de generación: ${new Date().toLocaleDateString()}`, { align: 'center' });
        doc.moveDown(2);

        doc.fontSize(14).text('Listado de Vibes Registrados:', { underline: true });
        doc.moveDown();

        vibes.forEach((vibe, i) => {
            doc.fontSize(12).fillColor('#6f42c1').text(`${i + 1}. ${vibe.vibe_name.toUpperCase()}`);
            doc.fontSize(10).fillColor('black').text(`   Categoría: ${vibe.category}`);
            doc.text(`   Autor: ${vibe.user_id ? vibe.user_id.username : 'Explorador'}`);
            doc.text(`   Ubicación: ${vibe.location.coordinates[1]}, ${vibe.location.coordinates[0]}`);
            doc.moveDown(0.5);
        });

        doc.end();
    } catch (err) { 
        res.status(500).send("Error al generar reporte: " + err.message); 
    }
});

// --- 5. LÓGICA DE USUARIOS (REGISTRO Y LOGIN) ---

router.post('/registro', async (req, res) => {
    try {
        let { username, email, password, cedula } = req.body;

        if (!validarCedula(cedula)) {
            return res.status(400).send("Cédula inválida. Verifique los 10 dígitos.");
        }

        const existe = await User.findOne({ username: username.toUpperCase() });
        if (existe) return res.status(400).send("El usuario ya existe.");

        const nuevoUsuario = new User({
            username: username.toUpperCase(), // Punto 7
            email: email.toLowerCase(),       // Punto 7
            password: password,               
            cedula: cedula,                   
            profile: { display_name: username.toUpperCase() } 
        });

        await nuevoUsuario.save();
        
        req.session.user = { id: nuevoUsuario._id, username: nuevoUsuario.username, role: 'user' };
        res.redirect('/explorar');
    } catch (err) {
        res.status(500).send("Error al registrar: " + err.message);
    }
});

router.post('/login', async (req, res) => {
    try {
        const { username } = req.body;
        const usuario = await User.findOne({ username: username.toUpperCase() });

        if (!usuario) return res.status(401).send("Usuario no encontrado");

        req.session.user = {
            id: usuario._id,
            username: usuario.username,
            role: usuario.username === 'ADMIN' ? 'admin' : 'user'
        };
        res.redirect('/explorar');
    } catch (err) {
        res.status(500).send("Error login");
    }
});

router.get('/logout', (req, res) => {
    req.session.destroy();
    res.redirect('/');
});

// --- 6. LÓGICA DE VIBES (CREAR Y ELIMINAR) ---

router.post('/vibe', isAuthenticated, upload.single('foto'), async (req, res) => {
    try {
        let rutaImagen = req.file ? `/uploads/${req.file.filename}` : (req.body.url_externa || '/img/default.jpg');

        const nuevoVibe = new Vibe({
            vibe_name: req.body.nombre.toUpperCase(),
            category: req.body.categoria.toUpperCase(),
            image_url: rutaImagen,
            user_id: req.session.user.id, 
            location: {
                type: "Point",
                coordinates: [parseFloat(req.body.lng), parseFloat(req.body.lat)]
            }
        });

        await nuevoVibe.save();
        res.redirect('/explorar');
    } catch (err) {
        res.status(500).send("Error al crear: " + err.message);
    }
});

router.post('/vibe/delete/:id', isAuthenticated, async (req, res) => {
    try {
        const vibe = await Vibe.findById(req.params.id);
        if (!vibe) return res.status(404).send("Vibe no encontrado");

        const isOwner = vibe.user_id && vibe.user_id.toString() === req.session.user.id.toString();
        const isAdmin = req.session.user.role === 'admin';

        if (isOwner || isAdmin) {
            if (vibe.image_url && vibe.image_url.startsWith('/uploads/')) {
                const imagePath = path.join(__dirname, '../public', vibe.image_url);
                if (fs.existsSync(imagePath)) fs.unlinkSync(imagePath);
            }
            await vibe.deleteOne();
            res.redirect('/explorar');
        } else {
            res.status(403).send("Permiso denegado");
        }
    } catch (err) {
        res.status(500).send(err.message);
    }
});

module.exports = router;