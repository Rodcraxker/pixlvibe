const mongoose = require('mongoose');

const vibeSchema = new mongoose.Schema({
    vibe_name: { type: String, required: true },
    image_url: String,
    user_id: { 
        type: mongoose.Schema.Types.ObjectId, 
        ref: 'User' // Debe coincidir con el nombre en models/User.js
    },
    location: {
        type: { type: String, default: 'Point' },
        coordinates: [Number] // [longitud, latitud]
    },
    category: String,
    stats: { 
        likes: { type: Number, default: 0 } 
    },
    created_at: { type: Date, default: Date.now }
});

vibeSchema.index({ location: "2dsphere" });

module.exports = mongoose.model('Vibe', vibeSchema);