import React, { useState, useEffect, useCallback, useRef } from 'react';

// --- API Service Definitions ---
// A curated list of high-quality, reputable providers with dynamic domain fetching.
const services = {
    'mail.gw': {
        name: 'Mail.gw',
        recommended: true,
        lifespan: 'Session-based',
        api: {
            checkStatus: async () => fetch('https://api.mail.gw/domains'),
            getDomains: async () => {
                const res = await fetch('https://api.mail.gw/domains');
                if (!res.ok) throw new Error('Could not fetch domains');
                const data = await res.json();
                return (data['hydra:member'] || []).map(d => d.domain);
            },
            createAccount: async (address) => {
                const password = Math.random().toString(36).substring(2);
                const accountRes = await fetch('https://api.mail.gw/accounts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ address, password }) });
                if (!accountRes.ok) throw new Error(`Account creation failed: ${ (await accountRes.json())['hydra:description'] || 'Unknown error'}`);
                const tokenRes = await fetch('https://api.mail.gw/token', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ address, password }) });
                if (!tokenRes.ok) throw new Error('Failed to get auth token');
                return { email: address, token: (await tokenRes.json()).token, service: 'mail.gw' };
            },
            getMessages: async (acc) => {
                const res = await fetch('https://api.mail.gw/messages', { headers: { 'Authorization': `Bearer ${acc.token}` } });
                if (!res.ok) return [];
                const data = await res.json();
                return (data['hydra:member'] || []).map(m => ({ id: m.id, from: m.from.address, subject: m.subject, date: m.createdAt }));
            },
            getMessageContent: async (acc, id) => {
                const res = await fetch(`https://api.mail.gw/messages/${id}`, { headers: { 'Authorization': `Bearer ${acc.token}` } });
                if (!res.ok) throw new Error('Could not fetch message content');
                const m = await res.json();
                return { id, from: m.from.address, subject: m.subject, date: m.createdAt, body: m.html?.[0] || m.text };
            }
        }
    },
    'mail.tm': {
        name: 'Mail.tm',
        recommended: true,
        lifespan: 'Session-based',
        api: {
            checkStatus: async () => fetch('https://api.mail.tm/domains'),
            getDomains: async () => {
                const res = await fetch('https://api.mail.tm/domains');
                if (!res.ok) throw new Error('Could not fetch domains');
                const data = await res.json();
                return (data['hydra:member'] || []).map(d => d.domain);
            },
            createAccount: async (address) => {
                const password = Math.random().toString(36).substring(2);
                const accountRes = await fetch('https://api.mail.tm/accounts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ address, password }) });
                 if (!accountRes.ok) throw new Error(`Account creation failed: ${ (await accountRes.json())['hydra:description'] || 'Unknown error'}`);
                const tokenRes = await fetch('https://api.mail.tm/token', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ address, password }) });
                if (!tokenRes.ok) throw new Error('Failed to get auth token');
                return { email: address, token: (await tokenRes.json()).token, service: 'mail.tm' };
            },
            getMessages: async (acc) => {
                const res = await fetch('https://api.mail.tm/messages', { headers: { 'Authorization': `Bearer ${acc.token}` } });
                if(!res.ok) return [];
                const data = await res.json();
                return (data['hydra:member'] || []).map(m => ({ id: m.id, from: m.from.address, subject: m.subject, date: m.createdAt }));
            },
            getMessageContent: async (acc, id) => {
                const res = await fetch(`https://api.mail.tm/messages/${id}`, { headers: { 'Authorization': `Bearer ${acc.token}` } });
                if (!res.ok) throw new Error('Could not fetch message content');
                const m = await res.json();
                return { id, from: m.from.address, subject: m.subject, date: m.createdAt, body: m.html?.[0] || m.text };
            },
        },
    },
    'getnada': {
        name: 'GetNada',
        recommended: true,
        lifespan: '7 days',
        api: {
            checkStatus: async () => fetch('https://getnada.com/api/v1/domains'),
            getDomains: async () => {
                const res = await fetch('https://getnada.com/api/v1/domains');
                if (!res.ok) throw new Error('Could not fetch domains');
                const data = await res.json();
                return data.map(d => d.name);
            },
            createAccount: async (address) => ({ email: address, token: null, service: 'getnada' }),
            getMessages: async (acc) => {
                const res = await fetch(`https://getnada.com/api/v1/inboxes/${acc.email}`);
                if (!res.ok) return [];
                const data = await res.json();
                return (data.msgs || []).map(m => ({ id: m.uid, from: m.f, subject: m.s, date: m.rf }));
            },
            getMessageContent: async (acc, id) => {
                const res = await fetch(`https://getnada.com/api/v1/messages/${id}`);
                if (!res.ok) throw new Error('Could not fetch message content');
                const m = await res.json();
                return { id, from: m.f, subject: m.s, date: m.rf, body: m.html || m.text };
            }
        }
    },
    'dropmail': {
        name: 'DropMail.me',
        recommended: true,
        lifespan: 'Session-based',
        api: {
            checkStatus: async () => fetch('https://dropmail.me/api/graphql/web-test-20230524', {
                method: 'POST', headers: { 'Content-Type': 'application/json'},
                body: JSON.stringify({ query: `mutation { introduceSession { id } }` })
            }),
            getDomains: async () => ['dropmail.me', 'yomail.info', '10mail.org', 'emltmp.com'],
            createAccount: async (address) => {
                const query = `mutation($input: IntroduceAddressInput!) { introduceAddress(input: $input) { id, address } }`;
                const variables = { input: { address } };
                const res = await fetch('https://dropmail.me/api/graphql/web-test-20230524', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ query, variables }) });
                if (!res.ok) throw new Error('Could not create DropMail session');
                const data = await res.json();
                if (data.errors) throw new Error(data.errors[0].message);
                const session = data.data.introduceAddress;
                return { email: session.address, token: session.id, service: 'dropmail' };
            },
            getMessages: async (acc) => {
                const query = `query($id: ID!) { session(id: $id) { mails { rawSize, fromAddr, toAddr, receivedAt, subject, text, html } } }`;
                const res = await fetch('https://dropmail.me/api/graphql/web-test-20230524', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ query, variables: { id: acc.token } }) });
                if (!res.ok) return [];
                const data = await res.json();
                return (data.data.session?.mails || []).map(m => ({ id: m.receivedAt, from: m.fromAddr, subject: m.subject, date: m.receivedAt, body: m.html || m.text }));
            },
            getMessageContent: async () => ({}) // Content is already in getMessages
        }
    },
    'guerrillamail': {
        name: 'GuerrillaMail',
        recommended: false,
        lifespan: '60 minutes',
        api: {
            checkStatus: async () => fetch('https://api.guerrillamail.com/ajax.php?f=get_email_address'),
            getDomains: async () => {
                const res = await fetch('https://api.guerrillamail.com/ajax.php?f=get_email_address');
                if (!res.ok) throw new Error('Could not fetch domains');
                return (await res.json()).domains;
            },
            createAccount: async (address) => {
                const [user] = address.split('@');
                const sessionRes = await fetch('https://api.guerrillamail.com/ajax.php?f=get_email_address');
                if(!sessionRes.ok) throw new Error('Could not start session.');
                const session = await sessionRes.json();
                const res = await fetch(`https://api.guerrillamail.com/ajax.php?f=set_email_user&email_user=${user}&sid_token=${session.sid_token}`);
                if (!res.ok) throw new Error('Could not set GuerrillaMail address');
                const data = await res.json();
                return { email: data.email_addr, token: data.sid_token, service: 'guerrillamail' };
            },
            getMessages: async (acc) => {
                const res = await fetch(`https://api.guerrillamail.com/ajax.php?f=check_email&sid_token=${acc.token}&seq=0`);
                if (!res.ok) return [];
                const data = await res.json();
                return (data?.list || []).map(m => ({ id: m.mail_id, from: m.mail_from, subject: m.mail_subject, date: new Date(m.mail_timestamp * 1000) }));
            },
            getMessageContent: async (acc, id) => {
                const res = await fetch(`https://api.guerrillamail.com/ajax.php?f=fetch_email&sid_token=${acc.token}&email_id=${id}`);
                if (!res.ok) throw new Error('Could not fetch message content');
                const m = await res.json();
                return { id, from: m.mail_from, subject: m.mail_subject, date: new Date(m.mail_timestamp * 1000), body: m.mail_body };
            },
        }
    },
     '1secmail': {
        name: '1secmail',
        recommended: false,
        lifespan: 'Short-lived',
        api: {
            checkStatus: async () => fetch('https://www.1secmail.com/api/v1/?action=getDomainList'),
            getDomains: async () => {
                const res = await fetch('https://www.1secmail.com/api/v1/?action=getDomainList');
                if (!res.ok) throw new Error('Could not fetch domains');
                return await res.json();
            },
            createAccount: async (address) => ({ email: address, token: null, service: '1secmail' }),
            getMessages: async (acc) => {
                const [login, domain] = acc.email.split('@');
                const res = await fetch(`https://www.1secmail.com/api/v1/?action=getMessages&login=${login}&domain=${domain}`);
                if (!res.ok) return [];
                const data = await res.json();
                return (data || []).map(m => ({ id: m.id, from: m.from, subject: m.subject, date: m.date }));
            },
            getMessageContent: async (acc, id) => {
                const [login, domain] = acc.email.split('@');
                const res = await fetch(`https://www.1secmail.com/api/v1/?action=readMessage&login=${login}&domain=${domain}&id=${id}`);
                if (!res.ok) throw new Error('Could not fetch message content');
                const m = await res.json();
                return { id, from: m.from, subject: m.subject, date: m.date, body: m.htmlBody || m.textBody };
            }
        }
    }
};

const Spinner = () => <div className="w-5 h-5 border-2 border-dashed rounded-full animate-spin border-sky-400"></div>;
const ClipboardIcon = ({ className = "w-5 h-5" }) => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className={className}><path strokeLinecap="round" strokeLinejoin="round" d="M15.666 3.888A2.25 2.25 0 0013.5 2.25h-3c-1.03 0-1.9.693-2.166 1.638m7.332 0c.055.194.084.4.084.612v0a2.25 2.25 0 01-2.25 2.25h-3a2.25 2.25 0 01-2.25-2.25V4.5A2.25 2.25 0 019 2.25h3a2.25 2.25 0 012.25 2.25v0" /><path strokeLinecap="round" strokeLinejoin="round" d="M16.5 6.75h-9a2.25 2.25 0 00-2.25 2.25v9a2.25 2.25 0 002.25 2.25h9a2.25 2.25 0 002.25-2.25v-9a2.25 2.25 0 00-2.25-2.25z" /></svg>;
const RefreshIcon = ({ className = "w-5 h-5" }) => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className={className}><path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0011.664 0l3.181-3.183m-11.664 0l4.992-4.993m-4.993 0l-3.181 3.183a8.25 8.25 0 000 11.664l3.181 3.183" /></svg>;
const TrashIcon = ({ className = "w-5 h-5" }) => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className={className}><path strokeLinecap="round" strokeLinejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.134-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.067-2.09 1.02-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" /></svg>;
const SparklesIcon = ({ className = "w-5 h-5" }) => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className={className}><path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09zM18.259 8.715L18 9.75l-.259-1.035a3.375 3.375 0 00-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 002.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 002.456 2.456L21.75 6l-1.035.259a3.375 3.375 0 00-2.456 2.456zM16.898 20.562L16.25 21.75l-.648-1.188a2.25 2.25 0 01-1.423-1.423L13.5 18.75l1.188-.648a2.25 2.25 0 011.423-1.423L17.25 15l.648 1.188a2.25 2.25 0 011.423 1.423L20.5 18.75l-1.188.648a2.25 2.25 0 01-1.423 1.423z" /></svg>;

function App() {
    const [isOnline, setIsOnline] = useState(navigator.onLine);
    const [serviceStatus, setServiceStatus] = useState({});
    const [selectedService, setSelectedService] = useState(Object.keys(services).find(key => services[key].recommended) || Object.keys(services)[0]);
    const [account, setAccount] = useState(null);
    const [messages, setMessages] = useState([]);
    const [selectedMessage, setSelectedMessage] = useState(null);
    const [loading, setLoading] = useState({ inbox: false, message: false, creating: false, domains: true });
    const [error, setError] = useState(null);
    const [copySuccess, setCopySuccess] = useState('');
    const [customUser, setCustomUser] = useState('');
    const [selectedDomain, setSelectedDomain] = useState('');
    const [availableDomains, setAvailableDomains] = useState([]);
    const [history, setHistory] = useState([]);
    const [showAllServices, setShowAllServices] = useState(false);
    const intervalRef = useRef(null);

    const checkAllServices = useCallback(async () => {
        const statusPromises = Object.entries(services).map(async ([key, service]) => {
            try {
                const start = Date.now();
                const response = await service.api.checkStatus();
                const latency = Date.now() - start;
                return { key, status: response.ok ? 'online' : 'offline', latency };
            } catch (e) { return { key, status: 'offline', latency: null }; }
        });
        const statuses = await Promise.all(statusPromises);
        setServiceStatus(statuses.reduce((acc, { key, status, latency }) => ({ ...acc, [key]: { status, latency } }), {}));
    }, []);

    useEffect(() => {
        try { const storedHistory = JSON.parse(localStorage.getItem('tempMailHistory') || '[]'); if (Array.isArray(storedHistory)) setHistory(storedHistory); } catch (e) { console.error("Failed to parse history", e); }
        
        const handleOnline = () => { setIsOnline(true); checkAllServices(); };
        const handleOffline = () => setIsOnline(false);

        window.addEventListener('online', handleOnline);
        window.addEventListener('offline', handleOffline);

        if(isOnline) checkAllServices();

        const statusInterval = setInterval(() => {
            if(navigator.onLine) checkAllServices();
        }, 120000);

        return () => {
            window.removeEventListener('online', handleOnline);
            window.removeEventListener('offline', handleOffline);
            clearInterval(statusInterval);
        };
    }, [checkAllServices, isOnline]);

    useEffect(() => {
        const fetchDomains = async () => {
            resetState(false);
            if(serviceStatus[selectedService]?.status !== 'online') {
                setError(`${services[selectedService].name} appears to be offline.`);
                setAvailableDomains([]);
                setSelectedDomain('');
                setLoading(p => ({...p, domains: false}));
                return;
            }
            setLoading(p => ({...p, domains: true}));
            try {
                const domains = await services[selectedService].api.getDomains();
                setAvailableDomains(domains);
                setSelectedDomain(domains[0] || '');
                setError(null);
            } catch (err) {
                setError(`Failed to fetch domains for ${services[selectedService].name}.`);
                setAvailableDomains([]);
                setSelectedDomain('');
            } finally {
                setLoading(p => ({...p, domains: false}));
            }
        };
        fetchDomains();
    }, [selectedService, serviceStatus]);

    const fetchMessages = useCallback(async (currentAccount) => {
        if (!currentAccount) return;
        const serviceAPI = services[currentAccount.service].api;
        try {
            const fetchedMessages = await serviceAPI.getMessages(currentAccount);
            setMessages(prev => {
                const existingIds = new Set(prev.map(m => m.id));
                const newMessages = (fetchedMessages || []).filter(m => m && m.id && !existingIds.has(m.id));
                return newMessages.length > 0 ? [...newMessages, ...prev].sort((a, b) => new Date(b.date) - new Date(a.date)) : prev;
            });
        } catch (err) { console.error(`Message fetch failed for ${currentAccount.service}:`, err); }
    }, []);

    const handleManualRefresh = useCallback(async () => {
        if (!account) return;
        setLoading(p => ({...p, inbox: true}));
        await fetchMessages(account);
        setLoading(p => ({...p, inbox: false}));
    }, [account, fetchMessages]);

    useEffect(() => {
        clearInterval(intervalRef.current);
        if (account) {
            handleManualRefresh();
            intervalRef.current = setInterval(() => fetchMessages(account), 15000);
        }
        return () => clearInterval(intervalRef.current);
    }, [account, fetchMessages, handleManualRefresh]);
    
    const addToHistory = (newAccount) => setHistory(prev => { const updated = [{ ...newAccount, createdAt: new Date().toISOString() }, ...prev.filter(item => item.email !== newAccount.email)].slice(0, 50); localStorage.setItem('tempMailHistory', JSON.stringify(updated)); return updated; });
    const deleteFromHistory = (email) => setHistory(prev => { const updated = prev.filter(item => item.email !== email); localStorage.setItem('tempMailHistory', JSON.stringify(updated)); return updated; });
    
    const reuseEmail = (item) => {
        resetState(true);
        setSelectedService(item.service);
        setAccount(item);
    };
    
    const createEmail = async (address) => {
        const currentServiceAPI = services[selectedService].api;
        setLoading({ inbox: false, message: false, creating: true });
        resetState(true);
        try {
            const newAccount = await currentServiceAPI.createAccount(address);
            setAccount(newAccount); addToHistory(newAccount); setError(null);
        } catch (err) { setError(`Failed to create account: ${err.message}`);
        } finally { setLoading({ inbox: false, message: false, creating: false }); }
    };
    
    const generateRandomEmail = async () => { if (!selectedDomain) { setError('No domains available for this service.'); return; } const user = Math.random().toString(36).substring(2, 10); await createEmail(`${user}@${selectedDomain}`); };
    const createCustomEmail = async (e) => { e.preventDefault(); if (customUser.trim() && selectedDomain) await createEmail(`${customUser.trim()}@${selectedDomain}`); };
    
    const readMessage = async (message) => {
        if (!account) return;
        const serviceAPI = services[account.service].api;
        setLoading(p => ({ ...p, message: true }));
        setSelectedMessage({ ...message, body: 'Loading...' });
        
        if (message.body && message.body !== 'Loading...') {
            setSelectedMessage(message);
            setLoading(p => ({ ...p, message: false }));
            return;
        }

        try {
            const content = await serviceAPI.getMessageContent(account, message.id);
            setSelectedMessage(prev => ({ ...prev, ...content }));
        } catch (err) { setError(`Could not fetch message: ${err.message}`); setSelectedMessage(prev => ({...prev, body: 'Error loading content.'})); } finally { setLoading(p => ({ ...p, message: false })); }
    };
    
    const handleCopy = () => {
        if (!account?.email) return;
        const textToCopy = account.email;
        const textArea = document.createElement("textarea");
        textArea.value = textToCopy;
        textArea.style.position = "fixed"; 
        textArea.style.top = "-9999px";
        textArea.style.left = "-9999px";
        document.body.appendChild(textArea);
        textArea.select();
        try {
            document.execCommand('copy');
            setCopySuccess('Copied!');
        } catch (err) {
            setError('Failed to copy.');
        } finally {
            document.body.removeChild(textArea);
        }
        setTimeout(() => setCopySuccess(''), 2000);
    };

    const resetState = (fullReset = true) => { if(fullReset) setAccount(null); setMessages([]); setSelectedMessage(null); setError(null); clearInterval(intervalRef.current); };

    const serviceKeys = Object.keys(services);
    const displayedServices = showAllServices ? serviceKeys : serviceKeys.slice(0, 4);

    return (
        <div className="bg-gray-900 text-gray-200 font-sans min-h-screen flex flex-col items-center p-4 selection:bg-sky-500 selection:text-white">
            <div className="w-full max-w-7xl mx-auto">
                <header className="text-center mb-6">
                    <h1 className="text-4xl md:text-5xl font-bold text-white">Pro Temp Mail <span className="text-sky-400">Client</span></h1>
                    <p className="text-gray-400 mt-2">Your powerful, multi-provider temporary email client.</p>
                </header>

                {!isOnline && (
                    <div className="w-full p-3 text-center bg-red-800/50 border-b border-red-700 text-white font-semibold mb-4 rounded-lg">
                        You are offline. Please check your internet connection.
                    </div>
                )}

                <div className="mb-6 bg-gray-800/50 p-4 rounded-xl border border-gray-700/50">
                    <label className="block text-sm font-medium text-gray-400 mb-2">Select Email Service Provider:</label>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                        {displayedServices.map(key => (
                             <button key={key} onClick={() => setSelectedService(key)} title={`${services[key].name} - ${serviceStatus[key]?.status || 'checking...'}`} className={`relative text-center px-3 py-2 rounded-lg border-2 transition-all duration-200 font-semibold flex items-center justify-center gap-2 ${selectedService === key ? 'bg-sky-600 border-sky-500 text-white' : 'bg-gray-700 border-transparent hover:bg-gray-600'}`}>
                                <span className={`w-3 h-3 rounded-full shrink-0 ${serviceStatus[key]?.status === 'online' ? 'bg-green-400 animate-pulse' : serviceStatus[key]?.status === 'offline' ? 'bg-red-500' : 'bg-yellow-400'}`}></span>
                                <span className="truncate">{services[key].name}</span>
                                {serviceStatus[key]?.status === 'online' && <span className="text-xs text-green-300">({serviceStatus[key].latency}ms)</span>}
                                {services[key].recommended && <span className="absolute -top-2 -right-2 bg-emerald-500 text-white text-xs font-bold px-2 py-0.5 rounded-full shadow-lg">✓</span>}
                            </button>
                        ))}
                    </div>
                    {!showAllServices && serviceKeys.length > 4 && (<button onClick={() => setShowAllServices(true)} className="w-full mt-3 text-sky-400 hover:text-sky-300 font-semibold text-sm">Show {serviceKeys.length - 4} More...</button>)}
                    {showAllServices && (<button onClick={() => setShowAllServices(false)} className="w-full mt-3 text-gray-400 hover:text-gray-300 font-semibold text-sm">Show Less...</button>)}
                </div>
                
                <div className="bg-amber-500/10 border border-amber-500/30 text-amber-300 px-4 py-3 rounded-lg my-4 text-sm"><strong>Warning:</strong> Do not use temporary emails for important personal data, financial transactions, or sensitive information. These inboxes are often public and not secure.</div>
                {error && <div className="bg-red-500/20 border border-red-500 text-red-300 px-4 py-3 rounded-lg my-4" onClick={() => setError(null)}>{error}</div>}

                <div className="bg-gray-800/50 backdrop-blur-sm border border-gray-700/50 rounded-xl shadow-2xl p-6 mb-6">
                     <div className="mb-6"><label className="block text-sm font-medium text-gray-400 mb-2">Your Temporary Email Address:</label><div className="flex flex-col md:flex-row gap-2"><div className="relative flex-grow"><input type="text" readOnly value={account?.email || (loading.creating ? 'Creating...' : '...')} className="w-full bg-gray-900 border border-gray-700 rounded-lg px-4 py-3 text-lg text-center md:text-left text-sky-300 font-mono focus:outline-none"/>{copySuccess && <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-sky-400">{copySuccess}</span>}</div><button onClick={handleCopy} disabled={!account?.email} className="flex items-center justify-center gap-2 bg-sky-600 hover:bg-sky-500 disabled:bg-gray-600 text-white font-bold py-3 px-4 rounded-lg"><ClipboardIcon /><span>Copy</span></button></div></div>
                    <div className="flex justify-center mb-6"><button onClick={generateRandomEmail} disabled={loading.creating || serviceStatus[selectedService]?.status !== 'online'} className="flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-500 disabled:bg-gray-600 text-white font-bold py-3 px-6 rounded-lg transition-colors text-lg"><SparklesIcon /><span>Generate Random Address</span></button></div>
                    <details className="bg-gray-900/50 rounded-lg p-1 group"><summary className="text-gray-300 font-medium cursor-pointer p-3 list-none flex justify-between">Create Custom Email</summary><form onSubmit={createCustomEmail} className="p-4 border-t border-gray-700 flex flex-col md:flex-row gap-2 items-center"><input type="text" placeholder="username" value={customUser} onChange={(e) => setCustomUser(e.target.value.toLowerCase().replace(/[^a-z0-9.-_]/g, ''))} className="w-full md:w-auto flex-grow bg-gray-800 border border-gray-600 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-sky-500" /><span className="text-xl text-gray-400">@</span>
                        {loading.domains ? <div className="flex-grow flex justify-center"><Spinner /></div> : <select value={selectedDomain} onChange={(e) => setSelectedDomain(e.target.value)} className="w-full md:w-auto flex-grow bg-gray-800 border border-gray-600 rounded-lg px-3 py-2 focus:outline-none" disabled={!availableDomains || availableDomains.length === 0}>{(!availableDomains || availableDomains.length === 0) ? <option>No domains available</option> : availableDomains.map(d => <option key={d} value={d}>{d}</option>)}</select>}
                    <button type="submit" disabled={!customUser || !selectedDomain || loading.creating || serviceStatus[selectedService]?.status !== 'online'} className="w-full md:w-auto bg-emerald-600 hover:bg-emerald-500 disabled:bg-gray-600 text-white font-bold py-2 px-4 rounded-lg">Create</button></form></details>
                </div>

                <div className="flex flex-col md:flex-row gap-6">
                     <div className="w-full md:w-2/5 lg:w-1/3"><div className="bg-gray-800/50 border border-gray-700/50 rounded-xl h-[60vh] flex flex-col">
                        <h2 className="text-xl font-semibold p-4 border-b border-gray-700 flex justify-between items-center">
                            <span>Inbox <span className="text-sm font-normal bg-sky-500/20 text-sky-300 rounded-full px-3 py-1">{messages.length}</span></span>
                            <div className="flex items-center gap-2">
                                <button onClick={handleManualRefresh} disabled={!account || loading.inbox} title="Refresh Inbox" className="p-2 rounded-full hover:bg-gray-700/50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors">
                                    <RefreshIcon className={`h-5 w-5 ${loading.inbox ? 'animate-spin' : ''}`} />
                                </button>
                                <button onClick={() => resetState(true)} title="New Session" className="p-2 rounded-full hover:bg-gray-700/50 transition-colors">
                                    <TrashIcon className="h-5 w-5 text-red-400" />
                                </button>
                            </div>
                        </h2>
                        <div className="overflow-y-auto flex-grow">{loading.inbox && messages.length === 0 && <div className="flex justify-center p-4"><Spinner /></div>}{!account && <div className="p-4 text-center text-gray-500">Generate or select an email.</div>}{account && !loading.inbox && messages.length === 0 && <div className="p-4 text-center text-gray-500">Waiting for emails...</div>}<ul>{messages.map(msg => (<li key={msg.id} onClick={() => readMessage(msg)} className={`p-4 border-b border-gray-700/50 cursor-pointer hover:bg-sky-500/10 ${selectedMessage?.id === msg.id ? 'bg-sky-500/20' : ''}`}><p className="font-bold truncate">{msg.from}</p><p className="text-sm truncate">{msg.subject}</p><p className="text-xs text-gray-500 mt-1">{new Date(msg.date).toLocaleString()}</p></li>))}</ul></div></div></div>
                    <div className="w-full md:w-3/5 lg:w-2/3"><div className="bg-gray-800/50 border border-gray-700/50 rounded-xl h-[60vh] flex flex-col"><h2 className="text-xl font-semibold p-4 border-b border-gray-700">Message</h2><div className="overflow-y-auto p-4 flex-grow">{loading.message && <div className="flex justify-center"><Spinner /></div>}{!selectedMessage && !loading.message && <div className="text-center text-gray-500 h-full flex items-center justify-center">Select an email to read.</div>}{selectedMessage && (<div><div className="border-b border-gray-700 pb-4 mb-4"><p><strong className="text-gray-400">From:</strong> {selectedMessage.from || 'N/A'}</p><p><strong className="text-gray-400">Subject:</strong> {selectedMessage.subject || 'N/A'}</p><p><strong className="text-gray-400">Date:</strong> {selectedMessage.date ? new Date(selectedMessage.date).toLocaleString() : 'N/A'}</p></div><div className="prose prose-invert max-w-none" dangerouslySetInnerHTML={{ __html: selectedMessage.body }} /></div>)}</div></div></div>
                </div>

                <div className="mt-8"><details className="bg-gray-800/50 border border-gray-700/50 rounded-xl p-1 group" open><summary className="text-gray-300 font-semibold cursor-pointer p-4 list-none flex justify-between text-lg">Email History ({history.length})</summary><div className="p-2 border-t border-gray-700 max-h-80 overflow-y-auto">{history.length === 0 ? (<p className="text-center text-gray-500 p-4">No history yet.</p>) : (<ul className="divide-y divide-gray-700/50">{history.map((item) => (<li key={item.email} className="p-3 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3"><div className="flex-grow min-w-0"><p className="font-mono text-sky-300 break-all">{item.email}</p><p className="text-xs text-gray-400 mt-1">Service: <span className="font-semibold">{services[item.service]?.name}</span> | Lifespan: <span className="font-semibold">{services[item.service]?.lifespan}</span></p></div><div className="flex gap-2 shrink-0 self-end sm:self-center"><button onClick={() => reuseEmail(item)} className="flex items-center gap-1.5 bg-sky-600 hover:bg-sky-500 text-white font-bold py-1 px-3 rounded-md text-sm"><RefreshIcon className="w-4 h-4" />Reuse</button><button onClick={() => deleteFromHistory(item.email)} className="flex items-center gap-1.5 bg-red-600/80 hover:bg-red-600 text-white font-bold py-1 px-3 rounded-md text-sm"><TrashIcon className="w-4 h-4"/>Delete</button></div></li>))}</ul>)}</div></details></div>
                <div className="mt-8"><details className="bg-gray-800/50 border border-gray-700/50 rounded-xl p-1 group"><summary className="text-gray-300 font-semibold cursor-pointer p-4 list-none flex justify-between text-lg">Privacy Policy & Terms of Service</summary><div className="p-6 border-t border-gray-700 prose prose-invert max-w-none text-gray-300">
                    <h4>Privacy Policy</h4>
                    <p>This application is a client for third-party temporary email services. We do not operate any mail servers. We value your privacy:</p>
                    <ul>
                        <li>This app does not collect, store, or transmit any personal data to our servers.</li>
                        <li>Your generated email history is stored **only** on your local device using your browser's localStorage. This data is never sent to us. Clearing your browser data will permanently delete your history.</li>
                        <li>We are not responsible for the privacy practices of the third-party email services listed. Please use them at your own discretion.</li>
                    </ul>
                    <h4>Terms of Service</h4>
                    <p>This application is provided "as is" without warranty of any kind. By using this app, you agree that:</p>
                    <ul>
                        <li>You are solely responsible for your use of the temporary email addresses generated.</li>
                        <li>The availability and functionality of the third-party email services can change at any time without notice.</li>
                        <li>The developer of this application is not liable for any data loss, damages, or misuse resulting from the use of this service.</li>
                    </ul>
                </div></details></div>
            </div>
        </div>
    );
}

export default App;
