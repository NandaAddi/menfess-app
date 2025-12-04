'use client'; 

import React, { useState, useEffect, useRef } from 'react';
import { Send, Copy, Sparkles, MessageCircle, ChevronRight, Lock, LogOut, Check, ArrowRight, AlertCircle, Download, X, Edit2, Image as ImageIcon, Upload, Save, User, Share2 } from 'lucide-react'; 
import { initializeApp } from 'firebase/app';
import { 
  getAuth, 
  signInWithPopup, 
  GoogleAuthProvider,
  signOut,
  onAuthStateChanged,
  signInAnonymously
} from 'firebase/auth';
import { 
  getFirestore, 
  collection, 
  addDoc, 
  onSnapshot, 
  query, 
  serverTimestamp,
  doc,
  setDoc,
  getDoc,
  where,
  updateDoc
} from 'firebase/firestore';
import html2canvas from 'html2canvas';

// --- FIREBASE CONFIGURATION ---
const firebaseConfig = {
  apiKey: "AIzaSyCd5UuWtLi5f8tA0tmyccYwwFUZNcHJ6uA",
  authDomain: "whisperlink-ad83d.firebaseapp.com",
  projectId: "whisperlink-ad83d",
  storageBucket: "whisperlink-ad83d.firebasestorage.app",
  messagingSenderId: "126080502676",
  appId: "1:126080502676:web:363cf25662a755cfaf5d81"
};

// Initialize Firebase
let app, auth, db;
try {
  app = initializeApp(firebaseConfig);
  auth = getAuth(app);
  db = getFirestore(app);
} catch (e) {
  console.error("Firebase Init Error:", e);
}

const googleProvider = new GoogleAuthProvider();

// --- ASSETS & CONSTANTS ---
const DOMAIN_NAME = "menfess.radiotepfm.web.id"; 

const AVATARS = [
  "https://api.dicebear.com/7.x/notionists/svg?seed=Felix",
  "https://api.dicebear.com/7.x/notionists/svg?seed=Aneka",
  "https://api.dicebear.com/7.x/notionists/svg?seed=Milo",
  "https://api.dicebear.com/7.x/notionists/svg?seed=Bella",
  "https://api.dicebear.com/7.x/avataaars/svg?seed=Ginger",
  "https://api.dicebear.com/7.x/avataaars/svg?seed=Midnight",
  "https://api.dicebear.com/7.x/lorelei/svg?seed=Sasha",
  "https://api.dicebear.com/7.x/lorelei/svg?seed=Rocky"
];

// --- COMPONENTS ---
const GlassCard = ({ children, className = "" }) => (
  <div className={`backdrop-blur-xl bg-white/40 border border-white/50 shadow-[0_8px_32px_0_rgba(31,38,135,0.07)] rounded-3xl ${className}`}>
    {children}
  </div>
);

const Button = ({ children, onClick, variant = 'primary', className = "", disabled = false, icon: Icon }) => {
  const baseStyle = "w-full py-4 rounded-2xl font-bold transition-all duration-300 transform hover:scale-[1.02] active:scale-[0.98] flex items-center justify-center gap-2";
  const variants = {
    primary: "bg-gradient-to-r from-violet-500 to-fuchsia-500 text-white shadow-lg shadow-violet-500/20 hover:shadow-violet-500/40",
    secondary: "bg-white text-gray-800 hover:bg-gray-50",
    google: "bg-white text-gray-700 border border-gray-200 hover:bg-gray-50 shadow-sm",
    ghost: "bg-transparent text-gray-600 hover:bg-white/20",
    danger: "bg-red-50 text-red-500 hover:bg-red-100"
  };

  return (
    <button 
      onClick={onClick} 
      disabled={disabled}
      className={`${baseStyle} ${variants[variant]} ${disabled ? 'opacity-50 cursor-not-allowed' : ''} ${className}`}
    >
      {Icon && <Icon size={20} />}
      {children}
    </button>
  );
};

// --- MAIN APP ---
export default function Home() {
  const [user, setUser] = useState(null);
  const [userData, setUserData] = useState(null); 
  const [view, setView] = useState('loading'); 
  const [tempUsername, setTempUsername] = useState(''); 
  const [messages, setMessages] = useState([]);
  const [targetUser, setTargetUser] = useState(''); 
  const [messageInput, setMessageInput] = useState('');
  const [notification, setNotification] = useState(null);
  const [isSending, setIsSending] = useState(false);
  
  // State Edit Profile
  const [showAvatarSelector, setShowAvatarSelector] = useState(false);
  // const [editName, setEditName] = useState(''); // DIHAPUS: State edit nama
  const profileFileRef = useRef(null); 

  // State Share & Custom BG
  const [shareMessage, setShareMessage] = useState(null); 
  const [showLinkShareModal, setShowLinkShareModal] = useState(false); // BARU: State modal share link
  const [isGeneratingImg, setIsGeneratingImg] = useState(false);
  const [bgType, setBgType] = useState('gradient');
  const [customBgUrl, setCustomBgUrl] = useState(null);
  const fileInputRef = useRef(null);
  const shareRef = useRef(null); 

  const showNotification = (msg, type = 'success') => {
    setNotification({ msg, type });
    setTimeout(() => setNotification(null), 4000);
  };

  // --- AUTH & DATA FLOW ---
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (currentUser) {
        setUser(currentUser);
        if (currentUser.isAnonymous) return; 

        try {
            const userDocRef = doc(db, "users", currentUser.uid);
            const unsubUser = onSnapshot(userDocRef, (doc) => {
              if (doc.exists()) {
                const data = doc.data();
                setUserData(data);
                // setEditName(data.username); // DIHAPUS
                setView('dashboard');
              } else {
                setView('setup-username');
              }
            });
            return () => unsubUser();
        } catch (err) {
            console.error(err);
            setView('landing');
        }
      } else {
        setUser(null);
        setUserData(null);
        setView('landing');
      }
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (view !== 'dashboard' || !userData?.username) return;
    const q = query(collection(db, 'messages'), where("to", "==", userData.username));
    const unsubscribeMessages = onSnapshot(q, (snapshot) => {
      const msgs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      const sortedMsgs = msgs.sort((a, b) => (b.timestamp?.seconds || 0) - (a.timestamp?.seconds || 0));
      setMessages(sortedMsgs);
    });
    return () => unsubscribeMessages();
  }, [view, userData]);

  // --- ACTIONS ---
  const handleGoogleLogin = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      showNotification("Gagal login: " + error.message, 'error');
    }
  };

  const handleSaveUsername = async () => {
    if (!tempUsername.trim() || tempUsername.length < 3) return;
    try {
      const defaultAvatar = `https://api.dicebear.com/7.x/notionists/svg?seed=${tempUsername}`;
      await setDoc(doc(db, "users", user.uid), {
        username: tempUsername.toLowerCase(),
        email: user.email,
        photoURL: defaultAvatar,
        createdAt: serverTimestamp()
      });
      setView('dashboard');
    } catch (error) {
      showNotification("Error: " + error.message, 'error');
    }
  };

  // Update Avatar dari Preset
  const handleChangeAvatar = async (url) => {
    try {
      await updateDoc(doc(db, "users", user.uid), { photoURL: url });
      showNotification("Avatar diperbarui!");
    } catch (error) {
      showNotification("Gagal ganti avatar", 'error');
    }
  };

  // Upload Avatar Custom
  const handleProfileUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (file.size > 1024 * 1024) { // Limit 1MB
       return showNotification("File terlalu besar (Max 1MB)", 'error');
    }

    const reader = new FileReader();
    reader.onloadend = async () => {
       const base64String = reader.result;
       try {
         await updateDoc(doc(db, "users", user.uid), { photoURL: base64String });
         showNotification("Foto profil berhasil diganti!");
       } catch (error) {
         showNotification("Gagal upload foto", 'error');
       }
    };
    reader.readAsDataURL(file);
  };

  // DIHAPUS: handleSaveProfileChanges karena tidak ada lagi ganti username di modal ini

  const handleLogout = async () => {
    await signOut(auth);
    setView('landing');
  };

  const handleSendMessage = async () => {
    if (!messageInput.trim()) return;
    setIsSending(true);
    try {
      if (!auth.currentUser) await signInAnonymously(auth);
      await addDoc(collection(db, 'messages'), {
        to: targetUser,
        content: messageInput,
        timestamp: serverTimestamp(),
        background: Math.floor(Math.random() * 3)
      });
      setMessageInput('');
      setView('sent-success');
    } catch (error) {
      showNotification('Gagal mengirim', 'error');
    } finally {
      setIsSending(false);
    }
  };

  // --- FITUR DOWNLOAD PNG ---
  const handleDownloadImage = async (fileNamePrefix) => {
    if (!shareRef.current) return;
    setIsGeneratingImg(true);
    try {
      await new Promise(resolve => setTimeout(resolve, 500));
      const canvas = await html2canvas(shareRef.current, {
        scale: 2, 
        backgroundColor: null,
        useCORS: true,
        logging: false,
        windowWidth: 375,
        windowHeight: 667,
        ignoreElements: (element) => element.tagName === 'SCRIPT' || element.tagName === 'STYLE'
      });
      const image = canvas.toDataURL("image/png");
      const link = document.createElement("a");
      link.href = image;
      link.download = `${fileNamePrefix}-${userData.username}.png`;
      link.click();
      showNotification("Gambar didownload! Cek galeri.");
    } catch (err) {
      console.error(err);
      showNotification("Gagal membuat gambar: " + err.message, "error");
    } finally {
      setIsGeneratingImg(false);
    }
  };

  // --- HANDLE BACKGROUND UPLOAD (SHARE CARD) ---
  const handleBgUpload = (e) => {
    const file = e.target.files[0];
    if (file) {
      const url = URL.createObjectURL(file);
      setCustomBgUrl(url);
      setBgType('image');
    }
  };

  // --- MODAL & POPUPS ---

  // 1. Edit Profile Modal (Tanpa Ganti Username)
  const renderProfileModal = () => (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-fade-in">
      <div className="bg-white rounded-3xl p-6 max-w-sm w-full shadow-2xl flex flex-col gap-4 max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-center">
          <h3 className="text-xl font-bold text-gray-800">Ganti Foto Profil</h3>
          <button onClick={() => setShowAvatarSelector(false)} className="p-2 hover:bg-gray-100 rounded-full"><X size={20}/></button>
        </div>

        {/* Section Ganti Foto */}
        <div>
            <label className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2 block">Upload Foto</label>
            
            {/* Tombol Upload Custom */}
            <button 
                onClick={() => profileFileRef.current?.click()}
                className="w-full py-3 mb-4 rounded-xl border-2 border-dashed border-gray-300 hover:border-fuchsia-500 hover:bg-fuchsia-50 transition flex items-center justify-center gap-2 text-gray-500 font-bold text-sm"
            >
                <Upload size={16} />
                Pilih dari Galeri
            </button>
            <input type="file" ref={profileFileRef} className="hidden" accept="image/*" onChange={handleProfileUpload} />

            {/* Grid Preset */}
            <p className="text-xs text-center text-gray-400 mb-2">- Atau pilih avatar -</p>
            <div className="grid grid-cols-4 gap-3">
            {AVATARS.map((url, idx) => (
                <button key={idx} onClick={() => handleChangeAvatar(url)} className="aspect-square rounded-xl overflow-hidden border-2 border-transparent hover:border-fuchsia-500 hover:scale-105 transition relative group">
                   <img src={url} alt="avatar" className="w-full h-full object-cover bg-gray-50" />
                   {userData?.photoURL === url && (
                       <div className="absolute inset-0 bg-black/20 flex items-center justify-center">
                           <Check className="text-white drop-shadow-md" size={20} />
                       </div>
                   )}
                </button>
            ))}
            </div>
        </div>
      </div>
    </div>
  );

  // 2. Share Message Modal (Balas Pesan)
  const renderShareModal = () => (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4 animate-fade-in overflow-y-auto">
      <div className="w-full max-w-sm flex flex-col items-center gap-6">
        
        {/* AREA KANVAS PESAN */}
        <div 
          ref={shareRef}
          style={{ 
            width: '375px', 
            minHeight: '667px', 
            backgroundImage: bgType === 'image' && customBgUrl 
              ? `url(${customBgUrl})` 
              : 'linear-gradient(135deg, #8EC5FC 0%, #E0C3FC 100%)',
            backgroundSize: 'cover',
            backgroundPosition: 'center',
            backgroundRepeat: 'no-repeat',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            textAlign: 'center',
            position: 'relative',
            overflow: 'hidden',
            fontFamily: 'sans-serif',
            color: '#000000', 
            boxSizing: 'border-box',
            padding: '40px 20px', 
            gap: '40px' 
          }} 
        >
            {bgType === 'gradient' && (
              <>
                <div style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', backgroundImage: 'url("https://www.transparenttextures.com/patterns/noise.png")', opacity: 0.2, mixBlendMode: 'overlay' }}></div>
              </>
            )}

            <div 
                style={{ 
                  position: 'relative',
                  width: '100%', 
                  maxWidth: '320px',
                  borderRadius: '2rem',
                  padding: '2.5rem 2rem', 
                  transform: 'rotate(-2deg)',
                  backgroundColor: 'rgba(255, 255, 255, 0.8)', 
                  border: '1px solid #ffffff',
                  boxShadow: '0 20px 40px rgba(0,0,0,0.1)',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  zIndex: 10,
                  marginTop: 'auto' 
                }}
            >
               <div style={{ 
                 fontWeight: 'bold', 
                 fontSize: shareMessage?.content.length > 100 ? '1.25rem' : '1.875rem', 
                 marginBottom: '1.5rem', 
                 lineHeight: '1.5', 
                 color: '#1f2937', 
                 wordWrap: 'break-word',
                 overflowWrap: 'break-word',
                 wordBreak: 'break-word',
                 whiteSpace: 'pre-wrap', 
                 width: '100%'
               }}>
                 "{shareMessage?.content}"
               </div>
               
               <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', fontWeight: 'bold', letterSpacing: '0.1em', fontSize: '0.875rem', textTransform: 'uppercase', color: '#6b7280' }}>
                 <div style={{ width: '2rem', height: '2px', backgroundColor: '#9ca3af' }}></div>
                 Anonymous
                 <div style={{ width: '2rem', height: '2px', backgroundColor: '#9ca3af' }}></div>
               </div>
            </div>

            <div style={{ 
              display: 'flex', 
              flexDirection: 'column', 
              alignItems: 'center', 
              gap: '0.5rem', 
              zIndex: 10,
              marginTop: 'auto' 
            }}>

               <p style={{ fontWeight: 'bold', fontSize: '0.8rem', letterSpacing: '-0.025em', marginTop: '0.5rem', color: 'rgba(255, 255, 255, 0.9)', textShadow: '0 2px 4px rgba(0,0,0,0.1)' }}>
                 {DOMAIN_NAME}/u/{userData?.username}
               </p>
            </div>
        </div>

        <div className="flex flex-col gap-3 w-full max-w-[375px]">
           <div className="flex gap-2">
             <button onClick={() => setBgType('gradient')} className={`flex-1 py-3 rounded-xl font-bold text-sm transition ${bgType === 'gradient' ? 'bg-white text-gray-900' : 'bg-gray-800 text-gray-400'}`}>Gradient</button>
             <button onClick={() => fileInputRef.current?.click()} className={`flex-1 py-3 rounded-xl font-bold text-sm transition flex items-center justify-center gap-2 ${bgType === 'image' ? 'bg-white text-gray-900' : 'bg-gray-800 text-gray-400'}`}><Upload size={16} /> Upload BG</button>
             <input type="file" ref={fileInputRef} className="hidden" accept="image/*" onChange={handleBgUpload} />
           </div>
           <Button onClick={() => handleDownloadImage("reply")} icon={Download} disabled={isGeneratingImg}>{isGeneratingImg ? 'Memproses...' : 'Download Gambar'}</Button>
           <Button onClick={() => setShareMessage(null)} variant="secondary">Batal</Button>
        </div>
      </div>
    </div>
  );

  // 3. Link Share Modal (Promosi Link Sendiri) - BARU
  const renderLinkShareModal = () => (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4 animate-fade-in overflow-y-auto">
      <div className="w-full max-w-sm flex flex-col items-center gap-6">
        
        {/* AREA KANVAS PROFIL */}
        <div 
          ref={shareRef}
          style={{ 
            width: '375px', 
            minHeight: '667px', 
            backgroundImage: bgType === 'image' && customBgUrl 
              ? `url(${customBgUrl})` 
              : 'linear-gradient(135deg, #FF9A9E 0%, #FECFEF 99%, #FECFEF 100%)', // Gradient beda dikit biar fresh
            backgroundSize: 'cover',
            backgroundPosition: 'center',
            backgroundRepeat: 'no-repeat',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            textAlign: 'center',
            position: 'relative',
            overflow: 'hidden',
            fontFamily: 'sans-serif',
            color: '#000000', 
            boxSizing: 'border-box',
            padding: '40px 20px', 
            gap: '40px' 
          }} 
        >
            {bgType === 'gradient' && (
              <div style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', backgroundImage: 'url("https://www.transparenttextures.com/patterns/noise.png")', opacity: 0.2, mixBlendMode: 'overlay' }}></div>
            )}

            {/* Kotak Profil */}
            <div 
                style={{ 
                  position: 'relative',
                  width: '100%', 
                  maxWidth: '320px',
                  borderRadius: '2rem',
                  padding: '2.5rem 2rem', 
                  transform: 'rotate(2deg)', // Rotasi kebalikan biar variasi
                  backgroundColor: 'rgba(255, 255, 255, 0.9)', 
                  border: '1px solid #ffffff',
                  boxShadow: '0 20px 40px rgba(0,0,0,0.1)',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  zIndex: 10,
                  marginTop: 'auto' 
                }}
            >
               {/* Foto Profil di Tengah */}
               <img 
                  src={userData?.photoURL} 
                  alt="Profile" 
                  style={{ width: '80px', height: '80px', borderRadius: '50%', objectFit: 'cover', marginBottom: '1rem', border: '3px solid white', boxShadow: '0 4px 10px rgba(0,0,0,0.1)' }} 
               />

               <div style={{ 
                 fontWeight: 'bold', 
                 fontSize: '1.5rem', 
                 marginBottom: '0.5rem', 
                 lineHeight: '1.4', 
                 color: '#1f2937', 
                 wordWrap: 'break-word',
               }}>
                 Send me anonymous messages!
               </div>
               
               <div style={{ fontSize: '0.9rem', color: '#6b7280', marginBottom: '1rem' }}>
                 I won't know who sent it 🤫
               </div>
            </div>

            <div style={{ 
              display: 'flex', 
              flexDirection: 'column', 
              alignItems: 'center', 
              gap: '0.5rem', 
              zIndex: 10,
              marginTop: 'auto' 
            }}>

               <p style={{ fontWeight: 'bold', fontSize: '0.9rem', letterSpacing: '-0.025em', marginTop: '0.5rem', color: 'rgba(255, 255, 255, 0.9)', textShadow: '0 2px 4px rgba(0, 0, 0, 0.1)' }}>
                 {DOMAIN_NAME}/u/{userData?.username}
               </p>
            </div>
        </div>

        <div className="flex flex-col gap-3 w-full max-w-[375px]">
           <div className="flex gap-2">
             <button onClick={() => setBgType('gradient')} className={`flex-1 py-3 rounded-xl font-bold text-sm transition ${bgType === 'gradient' ? 'bg-white text-gray-900' : 'bg-gray-800 text-gray-400'}`}>Gradient</button>
             <button onClick={() => fileInputRef.current?.click()} className={`flex-1 py-3 rounded-xl font-bold text-sm transition flex items-center justify-center gap-2 ${bgType === 'image' ? 'bg-white text-gray-900' : 'bg-gray-800 text-gray-400'}`}><Upload size={16} /> Upload BG</button>
             <input type="file" ref={fileInputRef} className="hidden" accept="image/*" onChange={handleBgUpload} />
           </div>
           <Button onClick={() => handleDownloadImage("profile")} icon={Download} disabled={isGeneratingImg}>{isGeneratingImg ? 'Memproses...' : 'Download Gambar'}</Button>
           <Button onClick={() => setShowLinkShareModal(false)} variant="secondary">Tutup</Button>
        </div>
      </div>
    </div>
  );

  // --- VIEWS ---

  const renderDashboard = () => (
    <div className="max-w-md mx-auto pt-8 px-4 pb-20">
      <header className="flex justify-between items-center mb-8 bg-white/40 p-3 rounded-full backdrop-blur-sm border border-white/50">
        <div className="flex items-center gap-3">
          <div className="relative group cursor-pointer" onClick={() => setShowAvatarSelector(true)}>
            <img src={userData?.photoURL || AVATARS[0]} alt="profile" className="w-12 h-12 rounded-full bg-gray-200 object-cover border-2 border-white shadow-sm" />
            <div className="absolute bottom-0 right-0 bg-gray-800 p-1 rounded-full text-white shadow-md border border-white">
               <Edit2 size={10} />
            </div>
          </div>
          <div>
            <h2 className="font-bold text-gray-800 leading-tight">@{userData?.username}</h2>
            <p className="text-gray-500 text-[10px] uppercase font-bold tracking-wider">Dashboard</p>
          </div>
        </div>
        <button onClick={handleLogout} className="p-2 bg-white rounded-full hover:bg-red-50 text-gray-400 hover:text-red-500 transition shadow-sm">
          <LogOut size={18} />
        </button>
      </header>

      <GlassCard className="p-6 mb-8 bg-gradient-to-br from-white/80 to-violet-50/80 relative overflow-hidden">
        <div className="flex justify-between items-start mb-4">
           <div>
             <h3 className="font-bold text-gray-700">Link Kamu</h3>
             <p className="text-xs text-gray-400">Bagikan ini di Story kamu</p>
           </div>
           <Sparkles className="text-yellow-400" size={20} />
        </div>
        
        <div className="flex items-center gap-2 bg-white p-3 rounded-xl mb-4 border border-gray-100 shadow-inner">
          <span className="text-gray-600 truncate text-sm flex-1 font-mono">{DOMAIN_NAME}/u/{userData?.username}</span>
          <button onClick={() => {navigator.clipboard.writeText(`https://${DOMAIN_NAME}/u/${userData?.username}`); showNotification('Link disalin!');}} className="p-2 bg-gray-100 rounded-lg hover:bg-gray-200">
             <Copy size={16} />
          </button>
        </div>
        
        <div className="grid grid-cols-2 gap-3">
            <Button 
                onClick={() => setShowLinkShareModal(true)}
                className="!py-3 text-sm font-semibold"
                icon={Share2}
            >
            Share Profile
            </Button>
            <Button 
                variant="secondary" 
                icon={ChevronRight} 
                className="!py-3 text-sm font-semibold border border-gray-200"
                onClick={() => {setTargetUser(userData?.username); setView('public-send');}}
            >
            Lihat publik
            </Button>
        </div>
      </GlassCard>

      <div className="space-y-4">
        <h3 className="font-bold text-gray-700 text-lg flex items-center gap-2 pl-2">
          <MessageCircle size={20} className="text-fuchsia-500" />
          Pesan Masuk ({messages.length})
        </h3>
        {messages.length === 0 ? (
          <div className="text-center py-12 opacity-50 bg-white/20 rounded-3xl border border-dashed border-gray-300">
            <Lock size={24} className="mx-auto mb-2 text-gray-400" />
            <p className="text-sm text-gray-500">Belum ada rahasia...</p>
          </div>
        ) : (
          messages.map((msg) => (
            <div key={msg.id} onClick={() => setShareMessage(msg)} className="cursor-pointer transition-transform hover:scale-[1.02] active:scale-[0.98]">
              <div className={`p-6 rounded-3xl shadow-sm border border-white/60 relative overflow-hidden
                   ${msg.background === 1 ? 'bg-gradient-to-br from-blue-50 to-indigo-50' : 
                     msg.background === 2 ? 'bg-gradient-to-br from-pink-50 to-rose-50' : 
                     'bg-gradient-to-br from-white to-gray-50'}`}>
                  
                  <div className="absolute top-4 right-4 text-gray-300">
                    <ImageIcon size={18} />
                  </div>

                  <div className="font-bold text-gray-800 text-lg mb-4 text-center leading-relaxed">
                    "{msg.content}"
                  </div>
                  <div className="flex justify-center items-center gap-2">
                    <span className="text-[10px] font-bold bg-white/50 px-3 py-1 rounded-full text-gray-500 uppercase tracking-widest">
                       Reply on Story
                    </span>
                  </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );

  // ... (Bagian renderLanding, renderSetupUsername, renderPublicSend, renderSentSuccess SAMA SEPERTI SEBELUMNYA) ...
  const renderLanding = () => (
    <div className="flex flex-col items-center justify-center min-h-[80vh] text-center px-6">
      <div className="mb-6 p-4 bg-white/30 rounded-full shadow-xl animate-bounce">
        <Sparkles size={48} className="text-fuchsia-600" />
      </div>
      <h1 className="text-5xl font-black text-transparent bg-clip-text bg-gradient-to-r from-violet-600 to-fuchsia-600 mb-4 tracking-tight">Whisper Link</h1>
      <p className="text-gray-600 mb-8 max-w-xs mx-auto">Buat link rahasia di <b>{DOMAIN_NAME}</b>, ganti avatar lucu, dan share balasan keren di IG Story.</p>
      <Button onClick={handleGoogleLogin} variant="google" className="max-w-xs !py-3">
        Continue with Google
      </Button>
    </div>
  );

  const renderSetupUsername = () => (
    <div className="flex flex-col items-center justify-center min-h-[80vh] px-6">
      <GlassCard className="w-full max-w-md p-6">
        <h2 className="text-2xl font-bold mb-4">Buat Username</h2>
        <div className="bg-gray-50 p-3 rounded-xl border mb-4 flex gap-2">
          <span className="font-bold text-gray-400">{DOMAIN_NAME}/u/</span>
          <input type="text" placeholder="username" value={tempUsername} onChange={e => setTempUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))} className="bg-transparent outline-none flex-1 font-bold" />
        </div>
        <Button onClick={handleSaveUsername}>Mulai</Button>
      </GlassCard>
    </div>
  );

  const renderPublicSend = () => (
    <div className="max-w-md mx-auto pt-10 px-6 min-h-screen flex flex-col">
       <div className="flex-1 flex flex-col justify-center text-center">
        <img src={userData?.photoURL || `https://api.dicebear.com/7.x/notionists/svg?seed=${targetUser}`} className="w-20 h-20 rounded-full mx-auto mb-4 bg-white shadow-lg border-2 border-white object-cover" />
        <h2 className="font-bold text-gray-800">Kirim ke @{targetUser}</h2>
        <GlassCard className="p-6 my-6">
          <textarea className="w-full h-32 bg-transparent border-none outline-none text-center resize-none text-lg" placeholder="Apapun isi hatimu ungkapin cuy!" value={messageInput} onChange={e => setMessageInput(e.target.value)}></textarea>
        </GlassCard>
        <Button onClick={handleSendMessage} disabled={isSending || !messageInput}>{isSending ? '...' : 'Kirim'}</Button>
       </div>
       <button onClick={() => setView(user ? 'dashboard' : 'landing')} className="pb-8 text-gray-400 text-sm">Kembali</button>
    </div>
  );

  const renderSentSuccess = () => (
    <div className="flex flex-col items-center justify-center min-h-screen p-4 text-center">
       <Check size={64} className="text-green-500 mb-4" />
       <h2 className="text-2xl font-bold mb-8">Terkirim!</h2>
       <Button onClick={() => {setMessageInput(''); setView('public-send');}} variant="secondary">Kirim Lagi</Button>
    </div>
  );

  if (view === 'loading') return <div className="min-h-screen flex items-center justify-center"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-fuchsia-600"></div></div>;

  return (
    <div className="min-h-screen font-sans bg-gradient-to-br from-indigo-100 via-purple-100 to-pink-100 text-gray-800">
      {notification && <div className="fixed top-6 left-1/2 -translate-x-1/2 z-[60] bg-gray-900 text-white px-6 py-3 rounded-full shadow-xl text-sm font-bold flex gap-2 items-center">{notification.msg}</div>}
      
      {showAvatarSelector && renderProfileModal()}
      {shareMessage && renderShareModal()}
      {showLinkShareModal && renderLinkShareModal()}

      {view === 'landing' && renderLanding()}
      {view === 'setup-username' && renderSetupUsername()}
      {view === 'dashboard' && renderDashboard()}
      {view === 'public-send' && renderPublicSend()}
      {view === 'sent-success' && renderSentSuccess()}
    </div>
  );
}