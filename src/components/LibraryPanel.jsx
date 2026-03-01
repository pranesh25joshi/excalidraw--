import React, { useState, useMemo } from 'react';
import { SHAPE_LIBRARY } from '../utils/elements.js';

// Category icons & colors
const CATEGORY_META = {
  'Flowcharts':        { icon: '🔀', color: '#1971c2' },
  'Data Structures':   { icon: '🏗️', color: '#2f9e44' },
  'Algorithms':        { icon: '⚙️', color: '#1971c2' },
  'System Design':     { icon: '🏛️', color: '#7048e8' },
  'Databases':         { icon: '🗄️', color: '#c2255c' },
  'Networking':        { icon: '🌐', color: '#e8590c' },
  'Security':          { icon: '🔒', color: '#e03131' },
  'Operating Systems': { icon: '💻', color: '#099268' },
  'Development':       { icon: '🛠️', color: '#f08c00' },
  'Cloud':             { icon: '☁️', color: '#0c8599' },
  'Patterns':          { icon: '🧩', color: '#4263eb' },
  'Web Dev':           { icon: '🕸️', color: '#12b886' },
  'General':           { icon: '📦', color: '#495057' },
};

export default function LibraryPanel({ onInsert, onClose }) {
  const [search, setSearch] = useState('');
  const [collapsed, setCollapsed] = useState({});

  // Group items by category, filtered by search
  const grouped = useMemo(() => {
    const q = search.toLowerCase().trim();
    const groups = {};
    const order = [];
    for (const item of SHAPE_LIBRARY) {
      if (q && !item.name.toLowerCase().includes(q) && !item.category.toLowerCase().includes(q)) continue;
      if (!groups[item.category]) {
        groups[item.category] = [];
        order.push(item.category);
      }
      groups[item.category].push(item);
    }
    return { groups, order };
  }, [search]);

  const toggleCategory = (cat) => {
    setCollapsed(prev => ({ ...prev, [cat]: !prev[cat] }));
  };

  const totalCount = grouped.order.reduce((s, c) => s + grouped.groups[c].length, 0);

  return (
    <div className="library-panel">
      <div className="library-header">
        <h3>📚 Library</h3>
        <span className="library-count">{totalCount} templates</span>
        <button className="dialog-close" onClick={onClose}>✕</button>
      </div>
      <div className="library-search">
        <input
          type="text"
          placeholder="Search templates..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          autoFocus
        />
        {search && (
          <button className="library-search-clear" onClick={() => setSearch('')}>✕</button>
        )}
      </div>
      <div className="library-body">
        {grouped.order.length === 0 && (
          <div className="library-empty">No templates match "{search}"</div>
        )}
        {grouped.order.map(cat => {
          const meta = CATEGORY_META[cat] || { icon: '📦', color: '#495057' };
          const isCollapsed = collapsed[cat];
          const items = grouped.groups[cat];
          return (
            <div key={cat} className="library-category">
              <button
                className="library-category-header"
                onClick={() => toggleCategory(cat)}
                style={{ '--cat-color': meta.color }}
              >
                <span className="library-category-toggle">{isCollapsed ? '▸' : '▾'}</span>
                <span className="library-category-icon">{meta.icon}</span>
                <span className="library-category-name">{cat}</span>
                <span className="library-category-count">{items.length}</span>
              </button>
              {!isCollapsed && (
                <div className="library-grid">
                  {items.map((item, idx) => (
                    <button
                      key={idx}
                      className="library-item"
                      title={item.name}
                      onClick={() => onInsert(item.elements)}
                    >
                      <span className="library-item-icon">{getIcon(item.name, item.category)}</span>
                      <span className="library-item-label">{item.name}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function getIcon(name, category) {
  // Flowcharts
  if (name.includes('Start') || name.includes('End')) return '⬮';
  if (name.includes('Process')) return '▭';
  if (name.includes('Decision')) return '◇';
  if (name.includes('I/O')) return '⬦';
  if (name.includes('Connector') || name.includes('Arrow')) return '➜';
  if (name.includes('Subroutine')) return '⊞';
  if (name.includes('Document')) return '📄';
  if (name.includes('Delay')) return '⏳';
  // Data Structures
  if (name.includes('Array')) return '▦';
  if (name.includes('Linked')) return '🔗';
  if (name.includes('Stack')) return '📚';
  if (name.includes('Queue')) return '📬';
  if (name.includes('Binary') || name.includes('Tree')) return '🌳';
  if (name.includes('Hash')) return '#️⃣';
  if (name.includes('Graph')) return '🕸';
  if (name.includes('Heap')) return '⏫';
  if (name.includes('Trie')) return '🔤';
  // Algorithms
  if (name.includes('Loop') || name.includes('For')) return '🔄';
  if (name.includes('If') || name.includes('Branch')) return '🔀';
  if (name.includes('Recursion')) return '🪆';
  if (name.includes('Sort')) return '📊';
  if (name.includes('Search')) return '🔍';
  if (name.includes('Function')) return 'ƒ';
  // System Design
  if (name.includes('Load Balancer')) return '⚖️';
  if (name.includes('API Gateway')) return '🚪';
  if (name.includes('Server')) return '🖥️';
  if (name.includes('Microservice')) return '📦';
  if (name.includes('Message') || name.includes('Queue')) return '📨';
  if (name.includes('Cache')) return '⚡';
  if (name.includes('CDN')) return '🌍';
  if (name.includes('Proxy')) return '🔁';
  if (name.includes('Container')) return '📥';
  if (name.includes('Kubernetes') || name.includes('K8s')) return '☸️';
  if (name.includes('Rate')) return '🚦';
  if (name.includes('Circuit')) return '⛔';
  if (name.includes('Service Mesh')) return '🕸️';
  // Databases
  if (name.includes('SQL')) return '🗃️';
  if (name.includes('NoSQL')) return '📑';
  if (name.includes('Redis')) return '🔴';
  if (name.includes('Replica')) return '♻️';
  if (name.includes('Shard')) return '🧩';
  if (name.includes('Index')) return '📇';
  if (name.includes('Connection Pool')) return '🏊';
  if (name.includes('Database')) return '🗄️';
  // Networking
  if (name.includes('Router')) return '📡';
  if (name.includes('Firewall')) return '🧱';
  if (name.includes('VPN')) return '🔐';
  if (name.includes('DNS')) return '📋';
  if (name.includes('Client-Server')) return '↔️';
  if (name.includes('Packet')) return '📦';
  if (name.includes('TCP') || name.includes('UDP')) return '📤';
  if (name.includes('WebSocket')) return '🔌';
  // Security
  if (name.includes('Auth')) return '🔑';
  if (name.includes('Encrypt')) return '🔐';
  if (name.includes('SSL') || name.includes('TLS') || name.includes('Certificate')) return '📜';
  if (name.includes('WAF')) return '🛡️';
  if (name.includes('Token') || name.includes('JWT')) return '🎫';
  if (name.includes('OAuth')) return '🔓';
  if (name.includes('Key')) return '🗝️';
  if (name.includes('Shield') || name.includes('DDoS')) return '🛡️';
  // Operating Systems
  if (name.includes('Process')) return '⚙️';
  if (name.includes('Thread')) return '🧵';
  if (name.includes('CPU')) return '🧠';
  if (name.includes('Memory') || name.includes('RAM')) return '💾';
  if (name.includes('Disk') || name.includes('Storage')) return '💿';
  if (name.includes('File System')) return '📁';
  if (name.includes('Kernel')) return '🫀';
  if (name.includes('Scheduler')) return '📅';
  if (name.includes('Mutex') || name.includes('Lock') || name.includes('Semaphore')) return '🔒';
  if (name.includes('Page')) return '📃';
  // Development
  if (name.includes('Git')) return '🌿';
  if (name.includes('CI/CD') || name.includes('Pipeline')) return '🔧';
  if (name.includes('Review')) return '👀';
  if (name.includes('Sprint') || name.includes('Card')) return '🃏';
  if (name.includes('API Endpoint')) return '🔌';
  if (name.includes('Bug')) return '🐛';
  if (name.includes('Deploy')) return '🚀';
  if (name.includes('Test')) return '✅';
  // Cloud
  if (name.includes('Cloud')) return '☁️';
  if (name.includes('Serverless') || name.includes('Lambda')) return '⚡';
  if (name.includes('Region')) return '🌎';
  if (name.includes('Storage') || name.includes('S3') || name.includes('Bucket')) return '🪣';
  // Patterns
  if (name.includes('MVC')) return '🏗️';
  if (name.includes('Observer')) return '👁️';
  if (name.includes('Singleton')) return '1️⃣';
  if (name.includes('Factory')) return '🏭';
  // Web Dev
  if (name.includes('Browser')) return '🌐';
  if (name.includes('HTTP')) return '📡';
  if (name.includes('React') || name.includes('Component')) return '⚛️';
  if (name.includes('REST')) return '🔗';
  // General
  if (name.includes('Sticky') || name.includes('Note')) return '📝';
  if (name.includes('Label') || name.includes('Badge')) return '🏷️';
  if (name.includes('Divider')) return '➖';
  if (name.includes('Checkmark') || name.includes('Success')) return '✅';
  if (name.includes('Error') || name.includes('Cross')) return '❌';
  if (name.includes('Warning')) return '⚠️';
  if (name.includes('Info')) return 'ℹ️';
  if (name.includes('User') || name.includes('Actor')) return '👤';
  if (name.includes('Comment')) return '💬';
  return '◻';
}
