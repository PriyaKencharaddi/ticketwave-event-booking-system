import { useState } from 'react';
import { ApiEvent } from '../api/client';

interface Props {
  event: ApiEvent;
  onClose: () => void;
  onConfirmBooking: (eventId: number, tickets: number) => Promise<void>;
}

export default function Venue3DModal({ event, onClose, onConfirmBooking }: Props) {
  const totalSlots = Math.min(24, Math.max(12, event.seatsAvailable));
  const [selectedSeats, setSelectedSeats] = useState<string[]>(['A3', 'A4'].slice(0, Math.min(2, event.seatsAvailable)));
  const [submitting, setSubmitting] = useState(false);

  const rows = ['A', 'B', 'C'];
  const cols = [1, 2, 3, 4, 5, 6, 7, 8];

  const toggleSeat = (seatId: string, index: number) => {
    if (index >= event.seatsAvailable) return;
    setSelectedSeats((prev) =>
      prev.includes(seatId) ? prev.filter((s) => s !== seatId) : [...prev, seatId]
    );
  };

  const handleBook = async () => {
    if (selectedSeats.length < 1) return;
    setSubmitting(true);
    try {
      await onConfirmBooking(event.id, selectedSeats.length);
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-charcoal/50 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-2xl w-full p-6 md:p-8 shadow-xl border border-sage/20 space-y-6">
        <div className="flex justify-between items-start">
          <div>
            <span className="text-xs font-semibold px-3 py-1 rounded-full bg-skymist/30 text-charcoal">
              {event.eventCode} • {event.category}
            </span>
            <h3 className="text-2xl font-bold mt-2">{event.name}</h3>
            <p className="text-sm text-gray-500">{event.venue} • ₹{event.ticketPrice} / ticket</p>
          </div>
          <button onClick={onClose} className="p-2 rounded-full hover:bg-ivory">
            <span aria-hidden="true">×</span>
            <span className="sr-only">Close</span>
          </button>
        </div>

        {/* 3D Interactive Amphitheater */}
        <div className="bg-ivory rounded-2xl p-6 stage-perspective border border-sage/20">
          <div className="w-3/4 mx-auto h-8 rounded-full bg-gradient-to-r from-sage via-skymist to-terracotta text-white text-xs font-bold tracking-widest flex items-center justify-center shadow-md mb-6">
            3D ARENA STAGE
          </div>

          <div className="arena-tilt space-y-3">
            {rows.map((row, rIdx) => (
              <div key={row} className="flex justify-center gap-2">
                {cols.map((col) => {
                  const seatIdx = rIdx * 8 + (col - 1);
                  const seatId = `${row}${col}`;
                  const isUnavailable = seatIdx >= event.seatsAvailable;
                  const isSelected = selectedSeats.includes(seatId);

                  return (
                    <button
                      key={seatId}
                      disabled={isUnavailable}
                      onClick={() => toggleSeat(seatId, seatIdx)}
                      className={`w-9 h-9 rounded-t-xl text-xs font-semibold transition-all ${
                        isUnavailable
                          ? 'bg-gray-200 text-gray-400 cursor-not-allowed'
                          : isSelected
                          ? 'bg-terracotta text-white scale-110 shadow-md'
                          : 'bg-sage/25 text-charcoal hover:bg-sage/50'
                      }`}
                    >
                      {seatId}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>

          <div className="flex justify-center gap-6 mt-6 text-xs text-gray-600">
            <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-sage/30 inline-block" /> Available</span>
            <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-terracotta inline-block" /> Selected</span>
            <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-gray-200 inline-block" /> Sold / Locked</span>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row justify-between items-center gap-4 pt-2 border-t border-gray-100">
          <div>
            <p className="text-xs text-gray-500">Selected Seats ({selectedSeats.length})</p>
            <p className="font-bold text-lg text-charcoal">
              {selectedSeats.length > 0 ? selectedSeats.join(', ') : 'None'} •{' '}
              <span className="text-terracotta">₹{selectedSeats.length * event.ticketPrice}</span>
            </p>
          </div>
          <button
            disabled={selectedSeats.length === 0 || submitting}
            onClick={handleBook}
            className="w-full sm:w-auto px-6 py-3 rounded-xl bg-terracotta text-white font-semibold flex items-center justify-center gap-2 disabled:opacity-50 hover:opacity-95"
          >
            <span aria-hidden="true">✦</span>
            {submitting ? 'Confirming...' : `Confirm ${selectedSeats.length} Ticket(s)`}
          </button>
        </div>
      </div>
    </div>
  );
}
