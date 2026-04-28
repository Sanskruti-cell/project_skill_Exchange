import { useState, useRef, useEffect } from 'react';
import { MessageSquare, X, Send, Sparkles, Bot, User, ChevronDown } from 'lucide-react';
import { aiSuggestions, aiResponses } from '../data/dummyData';

const WELCOME = "Hey there! 👋 I'm your Train The Buddy AI Assistant. I can help you find the best skill matches, suggest learning paths, and guide you through the platform.\n\nWhat would you like to explore today?";

function renderText(text) {
  return text.split('\n').map((line, i) => {
    const parts = line.split(/(\*\*[^*]+\*\*)/g);
    return (
      <p key={i} className={i > 0 ? 'mt-1' : ''}>
        {parts.map((part, j) =>
          part.startsWith('**') && part.endsWith('**')
            ? <strong key={j} className="font-semibold">{part.slice(2, -2)}</strong>
            : part
        )}
      </p>
    );
  });
}

export default function AIChatbot() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([
    { id: 1, role: 'bot', text: WELCOME, time: 'Now' }
  ]);
  const [input, setInput] = useState('');
  const [typing, setTyping] = useState(false);
  const endRef = useRef(null);

  useEffect(() => {
    if (open) endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, open]);

  const getResponse = (msg) => {
    const lower = msg.toLowerCase();
    for (const [key, val] of Object.entries(aiResponses)) {
      if (lower.includes(key.toLowerCase().slice(0, 15))) return val;
    }
    if (lower.includes('match') || lower.includes('find')) return aiResponses["How do I find the best skill match?"];
    if (lower.includes('learn') || lower.includes('path')) return aiResponses["Suggest a learning path for Machine Learning"];
    if (lower.includes('exchange') || lower.includes('work') || lower.includes('how')) return aiResponses["How does skill exchange work?"];
    if (lower.includes('react') || lower.includes('skill')) return aiResponses["What skills should I learn as a React developer?"];
    return "Great question! I'm here to help you make the most of Train The Buddy. You can ask me about:\n\n• Finding skill matches\n• Learning path suggestions\n• How the platform works\n• Skill recommendations\n\nWhat specifically would you like to know?";
  };

  const send = (text) => {
    const msg = text || input.trim();
    if (!msg) return;
    const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    setMessages(prev => [...prev, { id: Date.now(), role: 'user', text: msg, time: now }]);
    setInput('');
    setTyping(true);
    setTimeout(() => {
      setTyping(false);
      setMessages(prev => [...prev, {
        id: Date.now() + 1, role: 'bot', text: getResponse(msg), time: now
      }]);
    }, 1000 + Math.random() * 800);
  };

  return (
    <>
      {/* Floating Button */}
      <button onClick={() => setOpen(o => !o)}
        className={`fixed bottom-6 right-6 z-50 w-14 h-14 rounded-2xl shadow-lg flex items-center justify-center transition-all duration-300 ${open ? 'bg-slate-700 rotate-0' : 'bg-brand-600 chatbot-bounce hover:bg-brand-700'}`}>
        {open ? <X size={22} className="text-white" /> : <Sparkles size={22} className="text-white" />}
        {!open && (
          <span className="absolute -top-1 -right-1 w-4 h-4 bg-amber-400 rounded-full border-2 border-white animate-pulse-slow" />
        )}
      </button>

      {/* Chat Window */}
      <div className={`fixed bottom-24 right-6 z-50 w-80 md:w-96 bg-white rounded-2xl shadow-2xl border border-slate-200 flex flex-col transition-all duration-300 overflow-hidden ${open ? 'opacity-100 translate-y-0 pointer-events-auto' : 'opacity-0 translate-y-4 pointer-events-none'}`}
        style={{ maxHeight: '560px' }}>
        {/* Header */}
        <div className="bg-gradient-to-r from-brand-700 to-brand-500 px-4 py-4 flex items-center gap-3">
          <div className="w-9 h-9 bg-white/20 rounded-xl flex items-center justify-center">
            <Bot size={20} className="text-white" />
          </div>
          <div className="flex-1">
            <p className="font-display font-bold text-white text-sm">Train The Buddy AI</p>
            <p className="text-brand-200 text-xs flex items-center gap-1">
              <span className="w-1.5 h-1.5 bg-green-400 rounded-full inline-block" />
              Online · Always ready to help
            </p>
          </div>
          <button onClick={() => setOpen(false)} className="text-white/70 hover:text-white transition-colors p-1">
            <ChevronDown size={20} />
          </button>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50" style={{ minHeight: '300px', maxHeight: '360px' }}>
          {messages.map(msg => (
            <div key={msg.id} className={`flex gap-2 ${msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'} animate-fade-in`}>
              <div className={`w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5 ${msg.role === 'bot' ? 'bg-brand-100' : 'bg-slate-200'}`}>
                {msg.role === 'bot'
                  ? <Sparkles size={13} className="text-brand-600" />
                  : <User size={13} className="text-slate-500" />}
              </div>
              <div className={`max-w-[80%] ${msg.role === 'user' ? 'items-end' : 'items-start'} flex flex-col gap-1`}>
                <div className={`px-3.5 py-2.5 rounded-2xl text-sm leading-relaxed ${
                  msg.role === 'bot'
                    ? 'bg-white text-slate-700 shadow-sm border border-slate-100 rounded-tl-sm'
                    : 'bg-brand-600 text-white rounded-tr-sm'
                }`}>
                  {renderText(msg.text)}
                </div>
                <p className="text-xs text-slate-400 px-1">{msg.time}</p>
              </div>
            </div>
          ))}

          {typing && (
            <div className="flex gap-2 animate-fade-in">
              <div className="w-7 h-7 rounded-full bg-brand-100 flex items-center justify-center flex-shrink-0">
                <Sparkles size={13} className="text-brand-600" />
              </div>
              <div className="bg-white border border-slate-100 rounded-2xl rounded-tl-sm px-4 py-3 shadow-sm">
                <div className="flex gap-1 items-center">
                  <div className="w-2 h-2 bg-brand-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                  <div className="w-2 h-2 bg-brand-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                  <div className="w-2 h-2 bg-brand-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                </div>
              </div>
            </div>
          )}
          <div ref={endRef} />
        </div>

        {/* Quick Suggestions */}
        <div className="px-3 pt-2 pb-1 bg-white border-t border-slate-100">
          <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-none" style={{ scrollbarWidth: 'none' }}>
            {aiSuggestions.slice(0, 3).map((s, i) => (
              <button key={i} onClick={() => send(s)}
                className="flex-shrink-0 px-2.5 py-1 bg-brand-50 text-brand-700 text-xs rounded-full border border-brand-100 hover:bg-brand-100 transition-colors whitespace-nowrap font-medium">
                {s.length > 28 ? s.slice(0, 28) + '…' : s}
              </button>
            ))}
          </div>
        </div>

        {/* Input */}
        <div className="p-3 bg-white border-t border-slate-100">
          <div className="flex items-center gap-2 bg-slate-50 rounded-xl px-3 py-2 border border-slate-200 focus-within:border-brand-300 focus-within:ring-2 focus-within:ring-brand-100 transition-all">
            <input value={input} onChange={e => setInput(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && send()}
              className="flex-1 bg-transparent text-sm text-slate-700 placeholder-slate-400 outline-none py-0.5"
              placeholder="Ask me anything..." />
            <button onClick={() => send()}
              className={`w-7 h-7 rounded-lg flex items-center justify-center transition-all ${input.trim() ? 'bg-brand-600 text-white hover:bg-brand-700' : 'bg-slate-200 text-slate-400'}`}>
              <Send size={13} />
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
