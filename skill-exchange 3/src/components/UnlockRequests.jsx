import { useState, useEffect } from 'react';
import { Check, X, Bell } from 'lucide-react';
import { BASE_URL } from '../services/api';
import { useToast } from './Toast';

export default function UnlockRequests({ userEmail }) {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const toast = useToast();

  useEffect(() => {
    fetchRequests();
    const interval = setInterval(fetchRequests, 5000);
    return () => clearInterval(interval);
  }, [userEmail]);

  const fetchRequests = async () => {
    try {
      if (!userEmail) return;
      const res = await fetch(`${BASE_URL}/unlock/pending?email=${userEmail}`);
      const data = await res.json();
      if (data.success) {
        setRequests(data.requests);
      }
    } catch (err) {
      console.error('Error fetching unlock requests:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleAccept = async (requestId) => {
    try {
      const res = await fetch(`${BASE_URL}/unlock/accept`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requestId, recipientEmail: userEmail }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message);

      toast.success('Request accepted! You can now chat freely. ✨');
      fetchRequests();
    } catch (err) {
      toast.error(err.message || 'Failed to accept request');
    }
  };

  const handleReject = async (requestId) => {
    try {
      const res = await fetch(`${BASE_URL}/unlock/reject`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requestId }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message);

      toast.success('Request rejected');
      fetchRequests();
    } catch (err) {
      toast.error(err.message || 'Failed to reject request');
    }
  };

  if (loading) return null;
  if (requests.length === 0) return null;

  return (
    <div className="fixed bottom-6 right-6 w-96 max-w-[calc(100vw-2rem)] z-50">
      <div className="card shadow-xl border-brand-200 border-2">
        <div className="flex items-center gap-2 p-5 border-b border-slate-100 bg-brand-50">
          <Bell size={20} className="text-brand-600" />
          <h3 className="font-display font-bold text-slate-900">Unlock Requests ({requests.length})</h3>
        </div>

        <div className="max-h-96 overflow-y-auto">
          {requests.map((req) => (
            <div key={req._id} className="p-4 border-b border-slate-100 last:border-0 hover:bg-slate-50 transition-colors">
              <div className="flex items-center gap-3 mb-3">
                {req.requesterAvatar ? (
                  <img
                    src={req.requesterAvatar}
                    alt={req.requesterName}
                    className="w-10 h-10 rounded-full object-cover"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-full bg-brand-400 flex items-center justify-center text-white font-bold flex-shrink-0">
                    {req.requesterName?.charAt(0)}
                  </div>
                )}
                <div className="flex-1">
                  <p className="font-semibold text-slate-800 text-sm">{req.requesterName}</p>
                  <p className="text-xs text-slate-500">{req.requesterEmail}</p>
                </div>
              </div>

              {req.message && (
                <p className="text-xs text-slate-600 mb-3 p-2 bg-slate-50 rounded">{req.message}</p>
              )}

              <div className="flex gap-2">
                <button
                  onClick={() => handleAccept(req._id)}
                  className="flex-1 flex items-center justify-center gap-1 py-2 bg-green-500 text-white rounded-lg text-sm font-semibold hover:bg-green-600 transition-colors"
                >
                  <Check size={14} /> Accept
                </button>
                <button
                  onClick={() => handleReject(req._id)}
                  className="flex-1 flex items-center justify-center gap-1 py-2 bg-red-500 text-white rounded-lg text-sm font-semibold hover:bg-red-600 transition-colors"
                >
                  <X size={14} /> Reject
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}