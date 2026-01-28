const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
    username: { 
        type: String, 
        required: [true, 'El nombre de usuario es obligatorio'], 
        unique: true,
        trim: true,
        uppercase: true 
    },
    email: { 
    type: String, 
    unique: true, // <--- Esto genera el error E11000
    lowercase: true 
},
    password: { 
        type: String, 
        required: [true, 'La contraseña es obligatoria'] 
    },
    cedula: { 
        type: String, 
        required: [true, 'La cédula es obligatoria'],
        unique: true,
        trim: true
    },
    telefono: { 
        type: String, 
        match: [/^[0-9]{10}$/, 'El celular debe tener exactamente 10 dígitos numéricos']
    },
    profile: {
        display_name: String,
        bio: { type: String, maxlength: 250 },
        joined_at: { type: Date, default: Date.now }
    },
    stats: {
        total_vibes: { type: Number, default: 0, min: 0 }
    }
}, {
    timestamps: true 
});

// Evita errores de recompilación en entornos como macOS con hot-reload
module.exports = mongoose.models.User || mongoose.model('User', userSchema);