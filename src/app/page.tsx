/* eslint-disable @typescript-eslint/no-explicit-any, react-hooks/set-state-in-effect */
'use client';

import { useState, useEffect, useMemo } from 'react';

interface EventRecord {
  id: string;
  title: string;
  description: string;
  event_type: 'hackathon' | 'ideathon' | 'competition' | 'meetup' | 'expo';
  mode: 'online' | 'offline';
  city?: string | null;
  date_start: string;
  date_end: string;
  registration_deadline?: string | null;
  source_name: string;
  source_url: string;
  prize_or_incentive?: string | null;
  tags: string[];
  ai_summary: string;
}

export default function EventDiscoveryPage() {
  const [events, setEvents] = useState<EventRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedMode, setSelectedMode] = useState<string>('all');
  const [selectedType, setSelectedType] = useState<string>('all');
  const [selectedCity, setSelectedCity] = useState<string>('all');
  const [selectedDateRange, setSelectedDateRange] = useState<string>('all');
  const [selectedTag, setSelectedTag] = useState<string>('all');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  
  // PWA installation prompt support
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [showInstallBtn, setShowInstallBtn] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [now] = useState(() => Date.now());

  const fetchEvents = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/events');
      const data = await res.json();
      if (data.success) {
        setEvents(data.events || []);
      }
    } catch (err) {
      console.error('Failed to load events:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setTimeout(() => setMounted(true), 0);
    fetchEvents();

    const handleBeforeInstall = (e: any) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setShowInstallBtn(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);

    const handleAppInstalled = () => {
      setShowInstallBtn(false);
      setDeferredPrompt(null);
      console.log('App successfully installed!');
    };

    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      const res = await fetch('/api/refresh');
      const data = await res.json();
      if (data.success) {
        alert(`Successfully refreshed! Extracted ${data.raw_count} and saved ${data.saved_count} events.`);
        fetchEvents();
      } else {
        alert(`Refresh failed: ${data.error || 'Unknown error'}`);
      }
    } catch (err) {
      console.error('Refresh error:', err);
      alert('Failed to refresh data store.');
    } finally {
      setRefreshing(false);
    }
  };

  const handleInstallClick = async () => {
    const promptEvent = deferredPrompt as any;
    if (!promptEvent) return;
    promptEvent.prompt();
    const { outcome } = await promptEvent.userChoice;
    console.log(`User prompt outcome: ${outcome}`);
    setShowInstallBtn(false);
    setDeferredPrompt(null);
  };

  // Extract cities list dynamically
  const cities = useMemo(() => {
    const list = new Set<string>();
    events.forEach(e => {
      if (e.mode === 'offline' && e.city) {
        list.add(e.city.trim());
      }
    });
    return Array.from(list).sort();
  }, [events]);

  // Extract tags list dynamically
  const popularTags = useMemo(() => {
    const counts: Record<string, number> = {};
    events.forEach(e => {
      if (Array.isArray(e.tags)) {
        e.tags.forEach(t => {
          const norm = t.trim().toUpperCase();
          if (norm) {
            counts[norm] = (counts[norm] || 0) + 1;
          }
        });
      }
    });
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 15)
      .map(entry => entry[0]);
  }, [events]);

  // Client filtering logic
  const filteredEvents = useMemo(() => {
    return events.filter(event => {
      // 1. Search Query Match
      const matchesSearch = 
        event.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        event.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (event.tags && event.tags.some(t => t.toLowerCase().includes(searchQuery.toLowerCase())));

      // 2. Mode Match
      const matchesMode = selectedMode === 'all' || event.mode === selectedMode;

      // 3. Event Type Match
      const matchesType = selectedType === 'all' || event.event_type === selectedType;

      // 4. City Match
      const matchesCity = selectedCity === 'all' || (event.mode === 'offline' && event.city === selectedCity);

      // 5. Date Range Match
      let matchesDate = true;
      if (selectedDateRange !== 'all') {
        const start = new Date(event.date_start).getTime();
        const diffMs = start - now;
        
        if (selectedDateRange === 'week') {
          // within 7 days
          matchesDate = diffMs >= 0 && diffMs <= 7 * 24 * 60 * 60 * 1000;
        } else if (selectedDateRange === 'month') {
          // within 30 days
          matchesDate = diffMs >= 0 && diffMs <= 30 * 24 * 60 * 60 * 1000;
        } else if (selectedDateRange === 'quarter') {
          // within 90 days
          matchesDate = diffMs >= 0 && diffMs <= 90 * 24 * 60 * 60 * 1000;
        }
      }

      // 6. Tag Match
      const matchesTag = selectedTag === 'all' || (event.tags && event.tags.some(t => t.toUpperCase() === selectedTag));

      return matchesSearch && matchesMode && matchesType && matchesCity && matchesDate && matchesTag;
    });
  }, [events, searchQuery, selectedMode, selectedType, selectedCity, selectedDateRange, selectedTag, now]);

  // Safe client-side date formatting
  const formatDate = (isoStr: string) => {
    if (!mounted) return '';
    try {
      const d = new Date(isoStr);
      return d.toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric'
      });
    } catch {
      return isoStr;
    }
  };

  // Helper to color event type tags
  const getTypeBadgeStyle = (type: string) => {
    switch (type) {
      case 'hackathon': return { bg: 'rgba(6, 182, 212, 0.12)', border: 'rgba(6, 182, 212, 0.3)', text: '#22d3ee' };
      case 'ideathon': return { bg: 'rgba(236, 72, 153, 0.12)', border: 'rgba(236, 72, 153, 0.3)', text: '#f472b6' };
      case 'meetup': return { bg: 'rgba(139, 92, 246, 0.12)', border: 'rgba(139, 92, 246, 0.3)', text: '#a78bfa' };
      case 'competition': return { bg: 'rgba(16, 185, 129, 0.12)', border: 'rgba(16, 185, 129, 0.3)', text: '#34d399' };
      default: return { bg: 'rgba(245, 158, 11, 0.12)', border: 'rgba(245, 158, 11, 0.3)', text: '#fbbf24' };
    }
  };

  const getDeadlineStatus = (deadlineStr?: string | null) => {
    if (!deadlineStr || !mounted) return null;
    const diff = new Date(deadlineStr).getTime() - now;
    if (diff < 0) return { text: 'Closed', color: '#ef4444' };
    const days = Math.ceil(diff / (1000 * 60 * 60 * 24));
    if (days <= 2) return { text: `Apply in ${days}d!`, color: '#f97316' };
    return { text: `Apply by ${formatDate(deadlineStr)}`, color: '#10b981' };
  };

  return (
    <>
      <div className="bg-glow-1"></div>
      <div className="bg-glow-2"></div>

      <div style={{ maxWidth: '1280px', margin: '0 auto', padding: '24px 16px' }}>
        {/* Header Block */}
        <header style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '16px',
          marginBottom: '32px',
          paddingBottom: '20px',
          borderBottom: '1px solid rgba(255, 255, 255, 0.05)'
        }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div style={{
                width: '40px',
                height: '40px',
                borderRadius: '10px',
                background: 'linear-gradient(135deg, var(--primary) 0%, var(--secondary) 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 4px 12px rgba(6, 182, 212, 0.3)'
              }}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"></path>
                  <line x1="4" y1="22" x2="4" y2="15"></line>
                </svg>
              </div>
              <h1 className="title-font" style={{ fontSize: '28px', fontWeight: '800', letterSpacing: '-0.5px' }}>
                Event <span style={{ background: 'linear-gradient(to right, var(--primary), var(--secondary))', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>Discovery</span>
              </h1>
            </div>
            <p style={{ color: 'var(--text-muted)', fontSize: '14px', marginTop: '6px' }}>
              AP offline community meetups & global online hackathons aggregated in one place
            </p>
          </div>

          <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
            {showInstallBtn && (
              <button
                onClick={handleInstallClick}
                className="title-font"
                style={{
                  background: 'linear-gradient(to right, rgba(6,182,212,0.1), rgba(139,92,246,0.1))',
                  border: '1px solid rgba(6, 182, 212, 0.4)',
                  borderRadius: '12px',
                  color: 'var(--primary)',
                  padding: '10px 18px',
                  fontWeight: '600',
                  fontSize: '14px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  transition: 'all 0.2s'
                }}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                  <polyline points="7 10 12 15 17 10"></polyline>
                  <line x1="12" y1="15" x2="12" y2="3"></line>
                </svg>
                Install App
              </button>
            )}

            <button
              onClick={handleRefresh}
              disabled={refreshing}
              style={{
                background: 'rgba(255,255,255,0.04)',
                border: '1px solid rgba(255,255,255,0.08)',
                borderRadius: '12px',
                color: '#fff',
                padding: '10px 18px',
                fontSize: '14px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                transition: 'all 0.2s',
                opacity: refreshing ? 0.7 : 1
              }}
            >
              <svg 
                style={{ animation: refreshing ? 'spin 1s linear infinite' : 'none' }}
                width="16" 
                height="16" 
                viewBox="0 0 24 24" 
                fill="none" 
                stroke="currentColor" 
                strokeWidth="2"
              >
                <path d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.57-8.38l5.67-5.67"></path>
              </svg>
              {refreshing ? 'Syncing Store...' : 'Sync Store'}
            </button>
          </div>
        </header>

        {/* Global Search */}
        <section style={{ marginBottom: '32px' }}>
          <div className="glass" style={{
            display: 'flex',
            alignItems: 'center',
            padding: '4px 16px',
            borderRadius: '16px',
            boxShadow: '0 8px 32px 0 rgba(0, 0, 0, 0.2)'
          }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--text-muted)" strokeWidth="2" style={{ marginRight: '12px' }}>
              <circle cx="11" cy="11" r="8"></circle>
              <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
            </svg>
            <input
              type="text"
              placeholder="Search by event title, tags, description, organizers..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{
                background: 'none',
                border: 'none',
                color: '#fff',
                width: '100%',
                padding: '14px 0',
                fontSize: '16px',
                outline: 'none'
              }}
            />
            {searchQuery && (
              <button 
                onClick={() => setSearchQuery('')}
                style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: '4px' }}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="18" y1="6" x2="6" y2="18"></line>
                  <line x1="6" y1="6" x2="18" y2="18"></line>
                </svg>
              </button>
            )}
          </div>
        </section>

        {/* Dynamic Layout */}
        <div style={{ display: 'grid', gridTemplateColumns: '280px 1fr', gap: '32px', alignItems: 'start' }} className="main-grid">
          {/* Sidebar Filters */}
          <aside className="glass" style={{ padding: '24px', borderRadius: '20px', display: 'flex', flexDirection: 'column', gap: '24px' }}>
            <div>
              <h3 className="title-font" style={{ fontSize: '16px', fontWeight: '700', marginBottom: '14px', color: '#fff' }}>Mode</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {['all', 'online', 'offline'].map((mode) => (
                  <label key={mode} style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '14px', textTransform: 'capitalize' }}>
                    <input
                      type="radio"
                      name="mode"
                      checked={selectedMode === mode}
                      onChange={() => { setSelectedMode(mode); if (mode === 'online') setSelectedCity('all'); }}
                      style={{ accentColor: 'var(--primary)' }}
                    />
                    {mode}
                  </label>
                ))}
              </div>
            </div>

            <div>
              <h3 className="title-font" style={{ fontSize: '16px', fontWeight: '700', marginBottom: '14px', color: '#fff' }}>Event Type</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {['all', 'hackathon', 'ideathon', 'competition', 'meetup', 'expo'].map((type) => (
                  <label key={type} style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '14px', textTransform: 'capitalize' }}>
                    <input
                      type="radio"
                      name="type"
                      checked={selectedType === type}
                      onChange={() => setSelectedType(type)}
                      style={{ accentColor: 'var(--primary)' }}
                    />
                    {type}
                  </label>
                ))}
              </div>
            </div>

            {selectedMode !== 'online' && cities.length > 0 && (
              <div>
                <h3 className="title-font" style={{ fontSize: '16px', fontWeight: '700', marginBottom: '12px', color: '#fff' }}>Andhra Pradesh City</h3>
                <select
                  value={selectedCity}
                  onChange={(e) => setSelectedCity(e.target.value)}
                  style={{
                    width: '100%',
                    background: 'var(--bg-input)',
                    border: '1px solid var(--border)',
                    borderRadius: '8px',
                    color: '#fff',
                    padding: '10px',
                    outline: 'none',
                    fontSize: '14px'
                  }}
                >
                  <option value="all">All Cities</option>
                  {cities.map(city => (
                    <option key={city} value={city}>{city}</option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <h3 className="title-font" style={{ fontSize: '16px', fontWeight: '700', marginBottom: '12px', color: '#fff' }}>Timeline</h3>
              <select
                value={selectedDateRange}
                onChange={(e) => setSelectedDateRange(e.target.value)}
                style={{
                  width: '100%',
                  background: 'var(--bg-input)',
                  border: '1px solid var(--border)',
                  borderRadius: '8px',
                  color: '#fff',
                  padding: '10px',
                  outline: 'none',
                  fontSize: '14px'
                }}
              >
                <option value="all">Any time</option>
                <option value="week">Next 7 Days</option>
                <option value="month">Next 30 Days</option>
                <option value="quarter">Next 90 Days</option>
              </select>
            </div>

            {popularTags.length > 0 && (
              <div>
                <h3 className="title-font" style={{ fontSize: '16px', fontWeight: '700', marginBottom: '12px', color: '#fff' }}>Popular Tags</h3>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  <button
                    onClick={() => setSelectedTag('all')}
                    style={{
                      background: selectedTag === 'all' ? 'var(--primary)' : 'rgba(255,255,255,0.05)',
                      border: 'none',
                      borderRadius: '6px',
                      color: selectedTag === 'all' ? '#000' : 'var(--text-muted)',
                      padding: '6px 10px',
                      fontSize: '11px',
                      fontWeight: '600',
                      cursor: 'pointer',
                      transition: 'all 0.15s'
                    }}
                  >
                    ALL
                  </button>
                  {popularTags.map(tag => (
                    <button
                      key={tag}
                      onClick={() => setSelectedTag(tag)}
                      style={{
                        background: selectedTag === tag ? 'var(--primary)' : 'rgba(255,255,255,0.05)',
                        border: 'none',
                        borderRadius: '6px',
                        color: selectedTag === tag ? '#000' : 'var(--text-muted)',
                        padding: '6px 10px',
                        fontSize: '11px',
                        fontWeight: '600',
                        cursor: 'pointer',
                        transition: 'all 0.15s'
                      }}
                    >
                      {tag}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </aside>

          {/* Events Listings Grid */}
          <main>
            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: '20px',
              flexWrap: 'wrap',
              gap: '12px'
            }}>
              <p style={{ color: 'var(--text-muted)', fontSize: '14px' }}>
                Showing <strong style={{ color: '#fff' }}>{filteredEvents.length}</strong> events
              </p>

              <div style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
                {/* Grid / List View Toggle */}
                <div style={{
                  background: 'rgba(255,255,255,0.03)',
                  border: '1px solid var(--border)',
                  borderRadius: '10px',
                  padding: '2px',
                  display: 'flex',
                  gap: '2px'
                }}>
                  <button
                    onClick={() => setViewMode('grid')}
                    style={{
                      background: viewMode === 'grid' ? 'rgba(255,255,255,0.08)' : 'none',
                      border: 'none',
                      borderRadius: '8px',
                      color: viewMode === 'grid' ? '#fff' : 'var(--text-muted)',
                      padding: '6px 12px',
                      fontSize: '12px',
                      fontWeight: '600',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '4px',
                      transition: 'all 0.15s'
                    }}
                  >
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                      <rect x="3" y="3" width="7" height="7"></rect>
                      <rect x="14" y="3" width="7" height="7"></rect>
                      <rect x="14" y="14" width="7" height="7"></rect>
                      <rect x="3" y="14" width="7" height="7"></rect>
                    </svg>
                    Grid
                  </button>
                  <button
                    onClick={() => setViewMode('list')}
                    style={{
                      background: viewMode === 'list' ? 'rgba(255,255,255,0.08)' : 'none',
                      border: 'none',
                      borderRadius: '8px',
                      color: viewMode === 'list' ? '#fff' : 'var(--text-muted)',
                      padding: '6px 12px',
                      fontSize: '12px',
                      fontWeight: '600',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '4px',
                      transition: 'all 0.15s'
                    }}
                  >
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                      <line x1="8" y1="6" x2="21" y2="6"></line>
                      <line x1="8" y1="12" x2="21" y2="12"></line>
                      <line x1="8" y1="18" x2="21" y2="18"></line>
                      <line x1="3" y1="6" x2="3.01" y2="6"></line>
                      <line x1="3" y1="12" x2="3.01" y2="12"></line>
                      <line x1="3" y1="18" x2="3.01" y2="18"></line>
                    </svg>
                    List
                  </button>
                </div>

                {(selectedMode !== 'all' || selectedType !== 'all' || selectedCity !== 'all' || selectedDateRange !== 'all' || selectedTag !== 'all') && (
                  <button
                    onClick={() => {
                      setSelectedMode('all');
                      setSelectedType('all');
                      setSelectedCity('all');
                      setSelectedDateRange('all');
                      setSelectedTag('all');
                    }}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: 'var(--primary)',
                      cursor: 'pointer',
                      fontSize: '14px',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '4px'
                    }}
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>

            {loading ? (
              // Skeleton Loader Grid
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '20px' }}>
                {[1, 2, 3, 4].map(idx => (
                  <div key={idx} className="glass" style={{ height: '240px', borderRadius: '16px', animation: 'pulse 1.5s infinite' }}></div>
                ))}
              </div>
            ) : filteredEvents.length === 0 ? (
              // Empty State
              <div className="glass" style={{
                padding: '48px',
                textAlign: 'center',
                borderRadius: '20px',
                color: 'var(--text-muted)'
              }}>
                <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" style={{ marginBottom: '16px', opacity: 0.5 }}>
                  <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
                  <line x1="16" y1="2" x2="16" y2="6"></line>
                  <line x1="8" y1="2" x2="8" y2="6"></line>
                  <line x1="3" y1="10" x2="21" y2="10"></line>
                </svg>
                <h4 style={{ color: '#fff', fontSize: '18px', fontWeight: '600', marginBottom: '8px' }}>No events found</h4>
                <p style={{ fontSize: '14px' }}>Try broadening your search query or resetting your active filters.</p>
              </div>
            ) : viewMode === 'grid' ? (
              // Real Grid Layout
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '20px' }}>
                {filteredEvents.map((event, idx) => {
                  const badge = getTypeBadgeStyle(event.event_type);
                  const deadline = getDeadlineStatus(event.registration_deadline);
                  
                  return (
                    <article 
                      key={event.id}
                      className="glass animate-fade-in"
                      style={{
                        padding: '24px',
                        borderRadius: '20px',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                        animationDelay: `${idx * 0.05}s`,
                        position: 'relative',
                        overflow: 'hidden'
                      }}
                    >
                      <div>
                        {/* Upper Badges */}
                        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '14px' }}>
                          <span style={{
                            backgroundColor: badge.bg,
                            border: `1px solid ${badge.border}`,
                            color: badge.text,
                            padding: '4px 10px',
                            borderRadius: '8px',
                            fontSize: '11px',
                            fontWeight: '700',
                            textTransform: 'uppercase',
                            letterSpacing: '0.5px'
                          }}>
                            {event.event_type}
                          </span>
                          
                          <span style={{
                            backgroundColor: event.mode === 'online' ? 'rgba(6,182,212,0.06)' : 'rgba(255,255,255,0.04)',
                            border: event.mode === 'online' ? '1px solid rgba(6,182,212,0.2)' : '1px solid rgba(255,255,255,0.06)',
                            color: event.mode === 'online' ? 'var(--primary)' : 'var(--text-muted)',
                            padding: '4px 10px',
                            borderRadius: '8px',
                            fontSize: '11px',
                            fontWeight: '600'
                          }}>
                            {event.mode === 'online' ? 'Global Online' : `Offline • ${event.city}`}
                          </span>
                        </div>

                        {/* Title */}
                        <h2 className="title-font" style={{
                          fontSize: '18px',
                          fontWeight: '700',
                          lineHeight: '1.4',
                          color: '#fff',
                          marginBottom: '10px'
                        }}>
                          {event.title}
                        </h2>

                        {/* AI Summary */}
                        <p style={{
                          fontSize: '13px',
                          color: 'rgba(255,255,255,0.9)',
                          lineHeight: '1.5',
                          marginBottom: '16px',
                          paddingLeft: '10px',
                          borderLeft: '2px solid var(--secondary)'
                        }}>
                          {event.ai_summary}
                        </p>

                        {/* Event Details */}
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '13px', color: 'var(--text-muted)', marginBottom: '18px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
                              <line x1="16" y1="2" x2="16" y2="6"></line>
                              <line x1="8" y1="2" x2="8" y2="6"></line>
                              <line x1="3" y1="10" x2="21" y2="10"></line>
                            </svg>
                            <span>
                              {formatDate(event.date_start)}
                              {event.date_end && event.date_end !== event.date_start && ` - ${formatDate(event.date_end)}`}
                            </span>
                          </div>

                          {event.prize_or_incentive && (
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--primary)' }}>
                              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <circle cx="12" cy="8" r="7"></circle>
                                <polyline points="8.21 13.89 7 23 12 20 17 23 15.79 13.88"></polyline>
                              </svg>
                              <span style={{ fontWeight: '500' }}>{event.prize_or_incentive}</span>
                            </div>
                          )}

                          {deadline && (
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: deadline.color }}>
                              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <circle cx="12" cy="12" r="10"></circle>
                                <polyline points="12 6 12 12 16 14"></polyline>
                              </svg>
                              <span style={{ fontWeight: '600' }}>{deadline.text}</span>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Footer Info & Button */}
                      <div>
                        {event.tags && event.tags.length > 0 && (
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', marginBottom: '14px' }}>
                            {event.tags.slice(0, 3).map((tag, idx) => (
                              <span key={idx} style={{
                                backgroundColor: 'rgba(255, 255, 255, 0.03)',
                                border: '1px solid rgba(255,255,255,0.05)',
                                color: 'rgba(255, 255, 255, 0.5)',
                                padding: '2px 6px',
                                borderRadius: '4px',
                                fontSize: '10px'
                              }}>
                                #{tag.trim().toUpperCase()}
                              </span>
                            ))}
                          </div>
                        )}

                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{ fontSize: '11px', color: 'rgba(255,255,255,0.3)' }}>
                            via {event.source_name}
                          </span>
                          <a
                            href={event.source_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{
                              backgroundColor: 'rgba(255, 255, 255, 0.05)',
                              border: '1px solid rgba(255, 255, 255, 0.1)',
                              borderRadius: '8px',
                              color: '#fff',
                              padding: '6px 12px',
                              fontSize: '12px',
                              fontWeight: '600',
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '4px',
                              transition: 'all 0.15s'
                            }}
                            onMouseOver={(e) => {
                              e.currentTarget.style.backgroundColor = 'var(--primary)';
                              e.currentTarget.style.color = '#000';
                            }}
                            onMouseOut={(e) => {
                              e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.05)';
                              e.currentTarget.style.color = '#fff';
                            }}
                          >
                            Details
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                              <line x1="7" y1="17" x2="17" y2="7"></line>
                              <polyline points="7 7 17 7 17 17"></polyline>
                            </svg>
                          </a>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              // Real List Layout (Horizontal Layout)
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {filteredEvents.map((event, idx) => {
                  const badge = getTypeBadgeStyle(event.event_type);
                  
                  return (
                    <article
                      key={event.id}
                      className="glass animate-fade-in"
                      style={{
                        padding: '16px 24px',
                        borderRadius: '16px',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '24px',
                        animationDelay: `${idx * 0.03}s`
                      }}
                    >
                      {/* Left Block: Event Meta & Types */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flex: 1, minWidth: 0 }}>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', width: '120px', flexShrink: 0 }}>
                          <span style={{
                            backgroundColor: badge.bg,
                            border: `1px solid ${badge.border}`,
                            color: badge.text,
                            padding: '2px 8px',
                            borderRadius: '6px',
                            fontSize: '10px',
                            fontWeight: '700',
                            textTransform: 'uppercase',
                            textAlign: 'center',
                            letterSpacing: '0.3px'
                          }}>
                            {event.event_type}
                          </span>
                          <span style={{
                            fontSize: '11px',
                            color: event.mode === 'online' ? 'var(--primary)' : 'var(--text-muted)',
                            textAlign: 'center',
                            fontWeight: '600'
                          }}>
                            {event.mode === 'online' ? 'Online' : event.city || 'Offline'}
                          </span>
                        </div>

                        {/* Title & AI Summary */}
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <h2 className="title-font" style={{
                            fontSize: '16px',
                            fontWeight: '700',
                            color: '#fff',
                            marginBottom: '4px',
                            textOverflow: 'ellipsis',
                            overflow: 'hidden',
                            whiteSpace: 'nowrap'
                          }}>
                            {event.title}
                          </h2>
                          <p style={{
                            fontSize: '13px',
                            color: 'var(--text-muted)',
                            textOverflow: 'ellipsis',
                            overflow: 'hidden',
                            whiteSpace: 'nowrap'
                          }}>
                            {event.ai_summary}
                          </p>
                        </div>
                      </div>

                      {/* Right Block: Dates, Info, & Button */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: '24px', flexShrink: 0 }}>
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', fontSize: '12px' }}>
                          <span style={{ color: '#fff', fontWeight: '600' }}>
                            {formatDate(event.date_start)}
                          </span>
                          {event.prize_or_incentive ? (
                            <span style={{ color: 'var(--primary)', fontWeight: '500', fontSize: '11px', marginTop: '2px' }}>
                              {event.prize_or_incentive}
                            </span>
                          ) : (
                            <span style={{ color: 'rgba(255,255,255,0.3)', fontSize: '11px', marginTop: '2px' }}>
                              via {event.source_name}
                            </span>
                          )}
                        </div>

                        <a
                          href={event.source_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{
                            backgroundColor: 'rgba(255, 255, 255, 0.05)',
                            border: '1px solid rgba(255, 255, 255, 0.1)',
                            borderRadius: '8px',
                            color: '#fff',
                            padding: '8px 16px',
                            fontSize: '12px',
                            fontWeight: '600',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '4px',
                            transition: 'all 0.15s'
                          }}
                          onMouseOver={(e) => {
                            e.currentTarget.style.backgroundColor = 'var(--primary)';
                            e.currentTarget.style.color = '#000';
                          }}
                          onMouseOut={(e) => {
                            e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.05)';
                            e.currentTarget.style.color = '#fff';
                          }}
                        >
                          Details
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                            <line x1="7" y1="17" x2="17" y2="7"></line>
                            <polyline points="7 7 17 7 17 17"></polyline>
                          </svg>
                        </a>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </main>
        </div>
      </div>
    </>
  );
}
