const express = require('express');
const router = express.Router();
const { requireAdmin } = require('../middlewares/auth');
const Reservation = require('../models/Reservation');
const Parking = require('../models/Parking');

// ✅ Créer une réservation
router.post('/', async (req, res) => {
  try {
    const { parkingId, car } = req.body;
    const startTime = new Date(req.body.startTime);
    const endTime = new Date(req.body.endTime);

    if (!(startTime < endTime) || endTime <= new Date()) {
      return res.status(400).json({ error: 'Créneau invalide' });
    }

    const parking = await Parking.findById(parkingId);
    if (!parking) {
      return res.status(404).json({ error: 'Parking not found' });
    }

    // Réservations actives qui chevauchent le créneau demandé
    const [overlap] = await Reservation.aggregate([
      { $match: { parking: parking._id, status: 'active', startTime: { $lt: endTime }, endTime: { $gt: startTime } } },
      { $count: 'total' }
    ]);
    if (overlap?.total >= parking.capacity) {
      return res.status(409).json({ error: 'Parking complet sur ce créneau' });
    }

    const reservation = await Reservation.create({
      user: req.user.userId,
      parking: parkingId,
      car,
      startTime,
      endTime
    });

    res.status(201).json(reservation);
  } catch (error) {
    console.error('Erreur lors de la création de réservation:', error);
    res.status(400).json({ error: 'Erreur lors de la création de réservation', details: error.message });
  }
});

// ✅ Obtenir les réservations : toutes pour un administrateur, les siennes pour un client
router.get('/', async (req, res) => {
  try {
    const reservations = await Reservation.find(req.user.role === 'admin' ? {} : { user: req.user.userId })
      .sort({ startTime: -1 })
      .populate('user', 'nom prenom email')
      .populate('parking', 'name')
      .populate('car', 'licensePlate');
    res.json(reservations);
  } catch (error) {
    console.error('Erreur lors de la récupération des réservations:', error);
    res.status(500).json({ error: 'Erreur lors de la récupération' });
  }
});

// ✅ Annuler une réservation
// PATCH : Annuler une réservation
router.patch('/:id/cancel', async (req, res) => {
  try {
    const reservation = await Reservation.findOneAndUpdate(
      { _id: req.params.id, ...(req.user.role !== 'admin' && { user: req.user.userId }) },
      { status: 'cancelled' },
      { new: true }
    );

    if (!reservation) {
      return res.status(404).json({ error: 'Réservation non trouvée' });
    }

    res.json(reservation);
  } catch (error) {
    console.error('Erreur lors de l’annulation de la réservation:', error);
    res.status(400).json({ error: 'Erreur lors de l’annulation' });
  }
});

// DELETE : Supprimer une réservation
router.delete('/:id', requireAdmin, async (req, res) => {
  try {
    const deleted = await Reservation.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ error: 'Réservation non trouvée' });
    }

    res.json({ message: 'Réservation supprimée avec succès', reservation: deleted });
  } catch (error) {
    console.error('Erreur lors de la suppression de la réservation:', error);
    res.status(400).json({ error: 'Erreur lors de la suppression' });
  }
});

module.exports = router;
