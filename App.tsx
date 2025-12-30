
import React, { useEffect, useRef, useState, useCallback } from 'react';
import { GameState, Particle, Obstacle, Vector2, TunnelSegment, Projectile, Ability, Theme, Star } from './types';
import { audio } from './services/audioService';

const THEMES: Theme[] = [
  { id: 'neon', name: 'NEON SURGE', primary: '#00f2ff', secondary: '#ffffff', bg: '#020208', wall: '#00f2ff', accent: '#ffffff', baseHue: 190, shipShape: 'ARROW', particleType: 'shard' },
  { id: 'magma', name: 'MAGMA CORE', primary: '#ff4400', secondary: '#ffcc00', bg: '#0a0200', wall: '#ff4400', accent: '#ffffff', baseHue: 15, shipShape: 'STEALTH', particleType: 'tri' },
  { id: 'emerald', name: 'MATRIX LINK', primary: '#00ff44', secondary: '#ccffdd', bg: '#000802', wall: '#00ff44', accent: '#ffffff', baseHue: 120, shipShape: 'HEX', particleType: 'rect' },
  { id: 'ether', name: 'VOID ETHER', primary: '#bc00ff', secondary: '#ff00d4', bg: '#050008', wall: '#bc00ff', accent: '#ffffff', baseHue: 280, shipShape: 'DIAMOND', particleType: 'circle' },
  { id: 'frost', name: 'ZERO POINT', primary: '#88ccff', secondary: '#ffffff', bg: '#00050a', wall: '#ffffff', accent: '#00f2ff', baseHue: 210, shipShape: 'WING', particleType: 'shard' }
];

const App: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [gameState, setGameState] = useState<GameState>(GameState.MENU);
  const [isAutoPilot, setIsAutoPilot] = useState(false);
  const [isCollapsing, setIsCollapsing] = useState(false);
  const [currentTheme, setCurrentTheme] = useState<Theme>(() => {
    const saved = localStorage.getItem('surge-theme');
    return THEMES.find(t => t.id === saved) || THEMES[0];
  });
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [energy, setEnergy] = useState(100);
  const [abilities, setAbilities] = useState<Ability[]>([
    { id: 'SHIELD', name: 'ION SHIELD', key: 'Q', cooldown: 10, currentCooldown: 0, duration: 3, activeTimer: 0, energyCost: 30 },
    { id: 'SLOW', name: 'TIME CRITICAL', key: 'E', cooldown: 15, currentCooldown: 0, duration: 4, activeTimer: 0, energyCost: 40 },
    { id: 'CANNON', name: 'VOID CANNON', key: 'R', cooldown: 20, currentCooldown: 0, duration: 0.5, activeTimer: 0, energyCost: 60 },
  ]);

  const [highScore, setHighScore] = useState(() => {
    return parseInt(localStorage.getItem('surge-high-score') || '0');
  });

  const engine = useRef({
    player: {
      x: window.innerWidth / 2, y: window.innerHeight * 0.85, targetX: window.innerWidth / 2, vx: 0,
      morph: 1, tilt: 0, tiltVel: 0, lane: 1, trail: [] as Vector2[], lastShot: 0, lives: 3, energy: 100, invuln: 0,
    },
    stars: [] as Star[],
    tunnel: [] as TunnelSegment[],
    tunnelCenter: window.innerWidth / 2,
    tunnelWidth: window.innerWidth * 0.5,
    obstacles: [] as Obstacle[],
    projectiles: [] as Projectile[],
    particles: [] as Particle[],
    speed: 7, frame: 0, difficulty: 1, shake: 0, hue: 190,
    deathFrame: false, startTime: 0, hitStop: 0, flicker: 0, splitPhase: 0, splitTimer: 0,
    chromatic: 0, glitch: 0, timeScale: 1.0, abilities: [] as Ability[],
    collapseTimer: 0, collapseSide: 0, // 0: none, 1: left, 2: right, 3: both
  });

  const drawDetailedShip = (ctx: CanvasRenderingContext2D, theme: Theme, scale: number, isAuto: boolean) => {
    ctx.save(); ctx.scale(scale, scale); ctx.shadowBlur = 15; ctx.shadowColor = isAuto ? '#fff' : theme.primary; ctx.lineWidth = 2;
    const p = theme.primary; const s = theme.secondary; const a = theme.accent;
    ctx.save();
    const tPulse = (Math.sin(engine.current.frame * 0.4) + 1) * 0.5;
    ctx.fillStyle = isAuto ? '#fff' : p; ctx.globalAlpha = 0.5 + tPulse * 0.5;
    ctx.beginPath(); ctx.moveTo(-15, 20); ctx.lineTo(15, 20); ctx.lineTo(0, 40 + tPulse * 20); ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.strokeStyle = isAuto ? '#fff' : p; ctx.fillStyle = isAuto ? p : s;
    switch (theme.shipShape) {
      case 'ARROW':
        ctx.beginPath(); ctx.moveTo(0, -60); ctx.lineTo(35, 25); ctx.lineTo(0, 10); ctx.lineTo(-35, 25); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = isAuto ? s : '#111'; ctx.beginPath(); ctx.moveTo(0, -45); ctx.lineTo(10, -10); ctx.lineTo(0, -5); ctx.lineTo(-10, -10); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = a; ctx.beginPath(); ctx.moveTo(25, 0); ctx.lineTo(45, 15); ctx.moveTo(-25, 0); ctx.lineTo(-45, 15); ctx.stroke();
        break;
      case 'STEALTH':
        ctx.beginPath(); ctx.moveTo(0, -55); ctx.lineTo(15, -15); ctx.lineTo(55, 35); ctx.lineTo(0, 5); ctx.lineTo(-55, 35); ctx.lineTo(-15, -15); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, -55); ctx.lineTo(0, 5); ctx.moveTo(15,-15); ctx.lineTo(25, 15); ctx.moveTo(-15,-15); ctx.lineTo(-25, 15); ctx.stroke();
        break;
      case 'HEX':
        ctx.beginPath(); for(let i=0; i<6; i++) { const ang = i*Math.PI/3 - Math.PI/2; ctx.lineTo(Math.cos(ang)*45, Math.sin(ang)*45); } ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = a; ctx.beginPath(); ctx.arc(0,0,10,0,Math.PI*2); ctx.fill();
        for(let i=0; i<6; i++) { const ang = i*Math.PI/3 - Math.PI/2; ctx.moveTo(0,0); ctx.lineTo(Math.cos(ang)*45, Math.sin(ang)*45); } ctx.stroke();
        break;
      case 'DIAMOND':
        ctx.beginPath(); ctx.moveTo(0,-65); ctx.lineTo(40,0); ctx.lineTo(0,65); ctx.lineTo(-40,0); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = a; ctx.strokeRect(-10, -30, 20, 60); ctx.beginPath(); ctx.moveTo(0,-65); ctx.lineTo(0,65); ctx.moveTo(-40,0); ctx.lineTo(40,0); ctx.stroke();
        break;
      case 'WING':
        ctx.beginPath(); ctx.moveTo(0,-60); ctx.lineTo(65, 35); ctx.lineTo(15, 15); ctx.lineTo(0, 30); ctx.lineTo(-15, 15); ctx.lineTo(-65, 35); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = p; ctx.fillRect(20, 20, 10, 5); ctx.fillRect(-30, 20, 10, 5);
        break;
    }
    ctx.restore();
  };

  const drawLightning = (ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, color: string, width: number) => {
    const dist = Math.sqrt((x2 - x1)**2 + (y2 - y1)**2);
    const steps = Math.floor(dist / 15);
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.strokeStyle = color; ctx.lineWidth = width; ctx.shadowBlur = 15; ctx.shadowColor = color;
    for (let i = 1; i <= steps; i++) {
        const t = i / steps; const targetX = x1 + (x2 - x1) * t; const targetY = y1 + (y2 - y1) * t;
        const offX = (Math.random() - 0.5) * 20; const offY = (Math.random() - 0.5) * 20;
        ctx.lineTo(targetX + offX, targetY + offY);
    }
    ctx.lineTo(x2, y2); ctx.stroke();
  };

  const createExplosion = useCallback((x: number, y: number, color: string, count: number, type: 'light' | 'rough' = 'light') => {
    for (let i = 0; i < count; i++) {
      engine.current.particles.push({
        x, y, vx: (Math.random() - 0.5) * (type === 'rough' ? 25 : 18), vy: (Math.random() - 0.5) * (type === 'rough' ? 25 : 18),
        life: 0.4 + Math.random() * 0.6, color: type === 'rough' ? (Math.random() > 0.5 ? '#fff' : currentTheme.primary) : color,
        size: type === 'rough' ? 1 + Math.random() * 5 : 1 + Math.random() * 3, rotation: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 0.5, shape: type === 'rough' ? currentTheme.particleType : (Math.random() > 0.4 ? 'tri' : 'rect')
      });
    }
  }, [currentTheme]);

  const triggerAbility = useCallback((id: string) => {
    const { player } = engine.current;
    const ability = engine.current.abilities.find(a => a.id === id);
    if (!ability || ability.currentCooldown > 0 || player.energy < ability.energyCost) return;
    player.energy -= ability.energyCost; ability.currentCooldown = ability.cooldown; ability.activeTimer = ability.duration;
    audio.playAbility(id); engine.current.shake = 15; engine.current.chromatic = 10; engine.current.glitch = 5;
    if (id === 'CANNON') engine.current.projectiles.push({ x: player.x, y: player.y, vy: -50, life: 1.0, type: 'BEAM' });
  }, []);

  const fireProjectile = useCallback(() => {
    const now = Date.now();
    if (now - engine.current.player.lastShot < 80) return;
    engine.current.player.lastShot = now; audio.playShoot();
    const px = engine.current.player.x; const py = engine.current.player.y - 10;
    engine.current.projectiles.push({ x: px - 18, y: py, vy: -35, life: 1.0, type: 'NORMAL' }, { x: px, y: py - 5, vy: -38, life: 1.0, type: 'NORMAL' }, { x: px + 18, y: py, vy: -35, life: 1.0, type: 'NORMAL' });
    engine.current.shake = Math.max(engine.current.shake, 4); engine.current.flicker = 0.3;
  }, []);

  const moveLane = useCallback((dir: number) => {
    if (gameState !== GameState.PLAYING || isAutoPilot) return;
    engine.current.player.lane = Math.max(0, Math.min(3, engine.current.player.lane + dir));
  }, [gameState, isAutoPilot]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if (key === 'a' || e.key === 'ArrowLeft') moveLane(-1);
      if (key === 'd' || e.key === 'ArrowRight') moveLane(1);
      if (key === 'q') triggerAbility('SHIELD');
      if (key === 'e') triggerAbility('SLOW');
      if (key === 'r') triggerAbility('CANNON');
      if (key === 'v') {
        setIsAutoPilot(prev => !prev);
        engine.current.glitch = 10;
        engine.current.shake = 10;
      }
      if (key === ' ' || key === 'w' || e.key === 'ArrowUp') {
        if (!isAutoPilot) fireProjectile();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [gameState, triggerAbility, isAutoPilot, moveLane, fireProjectile]);

  const initGame = useCallback(() => {
    const w = window.innerWidth; const h = window.innerHeight;
    Object.assign(engine.current.player, { x: w / 2, y: h * 0.85, targetX: w / 2, lane: 1, energy: 100, lives: 3, invuln: 0, tilt: 0, tiltVel: 0 });
    engine.current.timeScale = 1.0; engine.current.chromatic = 0; engine.current.glitch = 0; engine.current.hue = currentTheme.baseHue;
    engine.current.abilities = [
      { id: 'SHIELD', name: 'ION SHIELD', key: 'Q', cooldown: 10, currentCooldown: 0, duration: 3, activeTimer: 0, energyCost: 30 },
      { id: 'SLOW', name: 'TIME CRITICAL', key: 'E', cooldown: 15, currentCooldown: 0, duration: 4, activeTimer: 0, energyCost: 40 },
      { id: 'CANNON', name: 'VOID CANNON', key: 'R', cooldown: 20, currentCooldown: 0, duration: 0.5, activeTimer: 0, energyCost: 60 },
    ];
    setAbilities(engine.current.abilities); setLives(3); setEnergy(100); setScore(0);
    engine.current.tunnel = []; engine.current.obstacles = []; engine.current.projectiles = []; engine.current.particles = [];
    engine.current.collapseTimer = 0; engine.current.collapseSide = 0; setIsCollapsing(false);
    
    engine.current.stars = [];
    for(let i=0; i<300; i++) {
        engine.current.stars.push({
            x: Math.random() * w, y: Math.random() * h,
            size: 0.5 + Math.random() * 2, speed: 0.5 + Math.random() * 3,
            brightness: 0.2 + Math.random() * 0.8
        });
    }

    engine.current.tunnelCenter = w / 2; engine.current.tunnelWidth = w < 640 ? w * 0.7 : w * 0.6; 
    engine.current.speed = 7; engine.current.frame = 0; engine.current.deathFrame = false; engine.current.startTime = Date.now();
    for (let y = h + 200; y > -600; y -= 20) {
      engine.current.tunnel.push({ y, left: engine.current.tunnelCenter - engine.current.tunnelWidth / 2, right: engine.current.tunnelCenter + engine.current.tunnelWidth / 2 });
    }
    audio.resume();
  }, [currentTheme]);

  const spawnObstacle = useCallback(() => {
    if (Date.now() - engine.current.startTime < 2000) return;
    const { tunnel, splitPhase, collapseTimer } = engine.current;
    if (tunnel.length === 0) return;
    const latestSegment = tunnel[0];
    const typeRoll = Math.random();
    let type: Obstacle['type'] = 'PRISM';
    const currentTWidth = latestSegment.right - latestSegment.left;
    const laneWidth = currentTWidth / 4;
    const targetLane = Math.floor(Math.random() * 4);
    let x = latestSegment.left + (targetLane + 0.5) * laneWidth;
    let width = (window.innerWidth < 640 ? 12 : 20) + Math.random() * 15; 
    let sides = 3 + Math.floor(Math.random() * 4);
    let health = 1;

    if (collapseTimer > 0 && Math.random() > 0.4) {
      type = 'DEBRIS'; width = 40 + Math.random() * 40; sides = 3 + Math.floor(Math.random() * 3);
      if (engine.current.collapseSide === 1) x = latestSegment.left + 20;
      else if (engine.current.collapseSide === 2) x = latestSegment.right - 20;
    } else if (engine.current.splitTimer > 0) engine.current.splitTimer--;

    if (engine.current.splitPhase === 0 && Math.random() < 0.015 && score > 5000 && collapseTimer <= 0) { engine.current.splitPhase = 1; engine.current.splitTimer = 80; }
    if (engine.current.splitPhase === 1 && engine.current.splitTimer === 0) {
        engine.current.splitPhase = 2; engine.current.splitTimer = 250; 
        engine.current.obstacles.push({ id: 'div-' + Date.now(), x: latestSegment.left + currentTWidth / 2, y: latestSegment.y - 400, width: laneWidth * 0.4, height: 1500, sides: 4, rotation: 0, type: 'DIVIDER', passed: false, health: 999 });
        return;
    }
    if (engine.current.splitPhase === 2 && engine.current.splitTimer === 0) engine.current.splitPhase = 0;

    if (type !== 'DEBRIS') {
      if (typeRoll > 0.94 && splitPhase === 0) { type = 'HOLE'; width = laneWidth * 1.6; }
      else if (typeRoll > 0.85) { type = 'GATE'; width = laneWidth * 0.85; health = 3; }
      else if (typeRoll > 0.75) { type = 'CUTTER'; width = 30; health = 2; }
      else if (typeRoll < 0.2) { type = 'BIT'; width = 20; }
    }
    
    engine.current.obstacles.push({ id: Math.random().toString(36), x, y: latestSegment.y - 400, width, height: type === 'GATE' ? 14 : width, sides, rotation: Math.random() * Math.PI, type, passed: false, health, horizontalDir: Math.random() > 0.5 ? 1 : -1, oscillation: 0 });
  }, [score]);

  const update = useCallback(() => {
    if (engine.current.deathFrame) return;
    if (engine.current.hitStop > 0) { engine.current.hitStop--; return; }
    const w = window.innerWidth; const h = window.innerHeight;
    const { player, obstacles, projectiles, particles, tunnel, stars, collapseTimer } = engine.current;
    
    // Dynamic Map Destruction trigger
    if (engine.current.frame > 500 && engine.current.frame % 1200 === 0 && collapseTimer <= 0) {
        engine.current.collapseTimer = 300; // 5 seconds
        engine.current.collapseSide = Math.floor(Math.random() * 3) + 1;
        engine.current.shake = 25;
        setIsCollapsing(true);
        audio.playAbility('CANNON');
    }
    if (engine.current.collapseTimer > 0) {
        engine.current.collapseTimer--;
        if (engine.current.collapseTimer <= 0) setIsCollapsing(false);
    }

    let timeScale = 1.0;
    engine.current.abilities.forEach(a => {
      if (a.currentCooldown > 0) a.currentCooldown -= 1/60;
      if (a.activeTimer > 0) { a.activeTimer -= 1/60; if (a.id === 'SLOW') timeScale = 0.3; }
    });
    engine.current.timeScale = timeScale;
    
    if (engine.current.frame % 10 === 0) { setAbilities([...engine.current.abilities]); setEnergy(Math.floor(player.energy)); }
    const currentSpeed = (8 + (score / 40000)) * engine.current.timeScale;
    engine.current.speed = currentSpeed;
    if (player.invuln > 0) player.invuln--;
    player.energy = Math.min(100, player.energy + 0.1); 

    stars.forEach(s => {
        s.y += s.speed * engine.current.timeScale * 2;
        if(s.y > h) s.y = -20;
    });

    for (let i = tunnel.length - 1; i >= 0; i--) {
      tunnel[i].y += currentSpeed;
      if (tunnel[i].y > h + 500) tunnel.splice(i, 1);
    }

    while (tunnel.length === 0 || (tunnel[0] && tunnel[0].y > -400)) {
      const lastSegY = tunnel.length > 0 ? tunnel[0].y : h;
      let targetW = (w < 640 ? w * 0.65 : w * 0.55);
      if (engine.current.splitPhase === 1) targetW = w * 0.85;
      if (engine.current.collapseTimer > 0) targetW *= 0.65; // Implode tunnel

      engine.current.tunnelWidth += (targetW - engine.current.tunnelWidth) * 0.05;
      const freq = 0.003 + (engine.current.difficulty * 0.001); 
      const shift = Math.sin(engine.current.frame * freq) * 8;
      engine.current.tunnelCenter = Math.max(engine.current.tunnelWidth/2 + 20, Math.min(w - engine.current.tunnelWidth/2 - 20, engine.current.tunnelCenter + shift));
      
      const newSeg: TunnelSegment = { 
          y: lastSegY - 20, 
          left: engine.current.tunnelCenter - engine.current.tunnelWidth / 2, 
          right: engine.current.tunnelCenter + engine.current.tunnelWidth / 2,
          isFragmented: engine.current.collapseTimer > 0
      };
      
      // Jagged destruction
      if (engine.current.collapseTimer > 0) {
          if (engine.current.collapseSide === 1 || engine.current.collapseSide === 3) newSeg.left += Math.random() * 40;
          if (engine.current.collapseSide === 2 || engine.current.collapseSide === 3) newSeg.right -= Math.random() * 40;
      }

      tunnel.unshift(newSeg);
    }

    const playerSegment = tunnel.reduce((prev, curr) => Math.abs(curr.y - player.y) < Math.abs(prev.y - player.y) ? curr : prev);
    const currentTunnelWidth = playerSegment.right - playerSegment.left;
    const laneWidth = currentTunnelWidth / 4;

    if (isAutoPilot) {
      const laneThreats = [0, 0, 0, 0];
      const scanDistance = 600;
      obstacles.forEach(obs => {
        if (!obs.passed && obs.y < player.y && obs.y > player.y - scanDistance) {
          const obsLaneX = (obs.x - playerSegment.left) / laneWidth;
          const targetLane = Math.floor(obsLaneX);
          let weight = 100 * (1 - (player.y - obs.y) / scanDistance);
          if (obs.type === 'HOLE' || obs.type === 'DIVIDER' || obs.type === 'DEBRIS') weight *= 2;
          if (obs.type === 'BIT') weight = -50;
          if (targetLane >= 0 && targetLane < 4) laneThreats[targetLane] += weight;
          if (obs.width > laneWidth) { if (targetLane > 0) laneThreats[targetLane-1] += weight * 0.5; if (targetLane < 3) laneThreats[targetLane+1] += weight * 0.5; }
        }
      });
      let bestLane = player.lane; let minThreat = laneThreats[player.lane];
      for(let i=0; i<4; i++) { if (laneThreats[i] < minThreat) { minThreat = laneThreats[i]; bestLane = i; } }
      player.lane = bestLane;
      const imminentThreat = obstacles.find(o => !o.passed && Math.abs((o.x - playerSegment.left) / laneWidth - player.lane) < 0.5 && o.y > player.y - 300 && o.y < player.y);
      if (imminentThreat && imminentThreat.type !== 'BIT' && imminentThreat.type !== 'HOLE') { if (player.energy > 80) triggerAbility('CANNON'); else fireProjectile(); }
    }

    player.targetX = playerSegment.left + (player.lane + 0.5) * laneWidth;
    const oldX = player.x; player.x += (player.targetX - player.x) * 0.18; 
    player.x = Math.max(playerSegment.left + 12, Math.min(playerSegment.right - 12, player.x));
    player.vx = player.x - oldX;
    const targetTilt = Math.max(-0.6, Math.min(0.6, (player.vx / 10) * 1.4)); 
    player.tiltVel += (targetTilt - player.tilt) * 0.3; player.tiltVel *= 0.4; player.tilt += player.tiltVel;

    player.trail.forEach(tp => tp.y += currentSpeed); player.trail.unshift({ x: player.x, y: player.y });
    if (player.trail.length > 30) player.trail.pop();

    const shieldActive = engine.current.abilities.find(a => a.id === 'SHIELD')?.activeTimer! > 0;
    for (let i = projectiles.length - 1; i >= 0; i--) {
        const p = projectiles[i]; p.y += p.vy;
        if (p.type === 'BEAM') p.life -= 0.05; else p.life -= 0.02;
        if (p.y < -100 || p.life <= 0) projectiles.splice(i, 1);
    }
    if (engine.current.frame % 45 === 0) spawnObstacle();
    for (let i = obstacles.length - 1; i >= 0; i--) {
      const obs = obstacles[i]; const oType = obs.type; obs.y += currentSpeed;
      if (oType === 'CUTTER') {
          obs.rotation += 0.2; obs.x += (obs.horizontalDir || 0) * 4 * engine.current.timeScale;
          const obsSeg = tunnel.reduce((prev, curr) => Math.abs(curr.y - obs.y) < Math.abs(prev.y - player.y) ? curr : prev);
          if (obs.x < obsSeg.left + obs.width/2 || obs.x > obsSeg.right - obs.width/2) obs.horizontalDir! *= -1;
      } else if (oType === 'DIVIDER') {
          const obsSeg = tunnel.reduce((prev, curr) => Math.abs(curr.y - obs.y) < Math.abs(prev.y - player.y) ? curr : prev);
          obs.x = obsSeg.left + (obsSeg.right - obsSeg.left) / 2;
      }
      const dx = player.x - obs.x; const dy = player.y - obs.y;
      let hit = false;
      if (oType === 'DIVIDER' || oType === 'GATE') { if (Math.abs(dx) < obs.width/2 + 12 && Math.abs(dy) < (oType === 'DIVIDER' ? obs.height/2 : obs.height/2 + 12)) hit = true; }
      else { if (Math.sqrt(dx*dx + dy*dy) < obs.width/2 + 12) hit = true; }
      if (hit && !obs.passed) {
        if (oType === 'BIT') { setScore(s => s + 15000); player.energy = Math.min(100, player.energy + 20); audio.playCollect(); createExplosion(obs.x, obs.y, currentTheme.secondary, 40); obstacles.splice(i, 1); }
        else if (shieldActive) { createExplosion(obs.x, obs.y, currentTheme.accent, 20, 'rough'); setScore(s => s + 500); obstacles.splice(i, 1); }
        else if (player.invuln <= 0) {
            player.lives--; setLives(Math.max(0, player.lives)); audio.playImpact();
            engine.current.shake = 40; engine.current.chromatic = 15; engine.current.glitch = 10; player.invuln = 60; 
            createExplosion(player.x, player.y, currentTheme.secondary, 50, 'rough');
            if (oType !== 'DIVIDER' && oType !== 'HOLE') obstacles.splice(i, 1);
            if (player.lives <= 0) { audio.playDeath(); engine.current.deathFrame = true; setTimeout(() => setGameState(GameState.GAMEOVER), 800); }
        }
      }
      for (let j = projectiles.length - 1; j >= 0; j--) {
          const p = projectiles[j];
          if (p.type === 'BEAM') {
              if (Math.abs(p.x - obs.x) < obs.width && Math.abs(p.y - obs.y) < 1000) {
                  if (oType !== 'BIT' && oType !== 'HOLE' && oType !== 'DIVIDER') { setScore(s => s + 1000); createExplosion(obs.x, obs.y, currentTheme.primary, 20, 'rough'); obstacles.splice(i, 1); break; }
              }
          } else if (Math.sqrt((p.x-obs.x)**2 + (p.y-obs.y)**2) < obs.width/2 + 20) {
              if (oType === 'BIT' || oType === 'HOLE' || oType === 'DIVIDER') continue;
              projectiles.splice(j, 1); obs.health!--;
              if (obs.health! <= 0) { setScore(s => s + 3000); createExplosion(obs.x, obs.y, currentTheme.primary, 30, 'rough'); obstacles.splice(i, 1); break; }
          }
      }
      if (obstacles[i] && !obs.passed && obs.y > player.y + 120) { obs.passed = true; setScore(s => s + 2000); }
      if (obstacles[i] && obs.y > h + 500 && oType !== 'DIVIDER') obstacles.splice(i, 1);
    }
    for (let i = particles.length - 1; i >= 0; i--) {
      particles[i].x += particles[i].vx * engine.current.timeScale; particles[i].y += particles[i].vy * engine.current.timeScale;
      particles[i].life -= 0.02; if (particles[i].life <= 0) particles.splice(i, 1);
    }
    engine.current.shake *= 0.88; engine.current.chromatic *= 0.9; engine.current.glitch = Math.max(0, engine.current.glitch - 0.5);
    engine.current.flicker *= 0.85; engine.current.frame++; engine.current.hue = (engine.current.hue + 0.3) % 360;
  }, [score, spawnObstacle, gameState, triggerAbility, createExplosion, isAutoPilot, currentTheme, fireProjectile]);

  const draw = useCallback((ctx: CanvasRenderingContext2D) => {
    const w = window.innerWidth; const h = window.innerHeight;
    const { player, obstacles, projectiles, particles, tunnel, shake, chromatic, glitch, flicker, stars } = engine.current;
    const shieldActive = engine.current.abilities.find(a => a.id === 'SHIELD')?.activeTimer! > 0;
    const slowActive = engine.current.abilities.find(a => a.id === 'SLOW')?.activeTimer! > 0;

    const renderContent = (offsetX = 0, colorFilter?: string) => {
        ctx.save(); ctx.translate(offsetX, 0); if (colorFilter) ctx.globalCompositeOperation = colorFilter as any;

        ctx.save();
        for(let i=0; i<3; i++) {
            const nX = w/2 + Math.cos(engine.current.frame * 0.005 + i) * (w/4);
            const nY = h/2 + Math.sin(engine.current.frame * 0.003 + i) * (h/4);
            const grd = ctx.createRadialGradient(nX, nY, 0, nX, nY, w/2);
            grd.addColorStop(0, currentTheme.primary + '22');
            grd.addColorStop(1, 'transparent');
            ctx.fillStyle = grd; ctx.fillRect(0,0,w,h);
        }
        stars.forEach(s => {
            const alpha = s.brightness * (0.5 + Math.sin(engine.current.frame * 0.1 * s.speed) * 0.5);
            ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
            const warp = 1 + (score/20000);
            ctx.fillRect(s.x, s.y, s.size, s.size * warp);
        });
        ctx.restore();

        if (tunnel.length > 1) {
          // --- Draw Inner Tunnel Fill ---
          ctx.save();
          ctx.beginPath();
          // Trace left side from bottom to top
          for(let i=tunnel.length-1; i>=0; i--) {
              ctx.lineTo(tunnel[i].left, tunnel[i].y);
          }
          // Trace right side from top to bottom
          for(let i=0; i<tunnel.length; i++) {
              ctx.lineTo(tunnel[i].right, tunnel[i].y);
          }
          ctx.closePath();
          
          const innerGrd = ctx.createLinearGradient(0, 0, 0, h);
          innerGrd.addColorStop(0, currentTheme.bg);
          innerGrd.addColorStop(0.5, currentTheme.primary + '11');
          innerGrd.addColorStop(1, currentTheme.primary + '22');
          ctx.fillStyle = innerGrd;
          ctx.fill();

          // Flow lines inside tunnel
          ctx.strokeStyle = currentTheme.primary;
          ctx.lineWidth = 1;
          ctx.globalAlpha = 0.2;
          const flowOff = (engine.current.frame * 2) % 100;
          for (let y = flowOff; y < h; y += 100) {
            const seg = tunnel.reduce((prev, curr) => Math.abs(curr.y - y) < Math.abs(prev.y - y) ? curr : prev);
            ctx.beginPath();
            ctx.moveTo(seg.left + 5, y);
            ctx.lineTo(seg.right - 5, y);
            ctx.stroke();
          }
          ctx.restore();

          // Walls
          ctx.lineWidth = 3; ctx.strokeStyle = currentTheme.primary; ctx.shadowBlur = 15; ctx.shadowColor = currentTheme.primary;
          ctx.globalAlpha = 1;
          const drawWall = (side: 'left' | 'right') => {
              ctx.beginPath();
              tunnel.forEach((seg, i) => {
                  let px = side === 'left' ? seg.left : seg.right;
                  if (seg.isFragmented) px += (Math.random() - 0.5) * 10;
                  if (i === 0) ctx.moveTo(px, seg.y); else ctx.lineTo(px, seg.y);
              });
              ctx.stroke();
              ctx.beginPath(); ctx.setLineDash([10, 20]);
              tunnel.forEach((seg, i) => {
                let px = (side === 'left' ? seg.left : seg.right) + (side === 'left' ? -15 : 15);
                if (seg.isFragmented) px += (Math.random() - 0.5) * 15;
                if (i === 0) ctx.moveTo(px, seg.y); else ctx.lineTo(px, seg.y);
              });
              ctx.stroke(); ctx.setLineDash([]);
          };
          drawWall('left'); drawWall('right');
          if (Math.random() > 0.98) {
              const seg = tunnel[Math.floor(Math.random()*tunnel.length)];
              drawLightning(ctx, seg.left, seg.y, seg.right, seg.y, currentTheme.secondary, 2);
          }
        }

        particles.forEach(p => {
          ctx.save(); ctx.globalAlpha = p.life; ctx.fillStyle = p.color; ctx.translate(p.x, p.y);
          if (p.shape === 'shard' || currentTheme.particleType === 'shard') { ctx.rotate(p.rotation || 0); ctx.fillRect(-p.size, -p.size/4, p.size*2, p.size/2); }
          else if (p.shape === 'tri' || currentTheme.particleType === 'tri') { ctx.beginPath(); ctx.moveTo(0, -p.size); ctx.lineTo(p.size, p.size); ctx.lineTo(-p.size, p.size); ctx.fill(); }
          else if (currentTheme.particleType === 'rect') { ctx.fillRect(-p.size, -p.size, p.size*2, p.size*2); }
          else { ctx.beginPath(); ctx.arc(0,0,p.size,0,Math.PI*2); ctx.fill(); }
          ctx.restore();
        });

        obstacles.forEach(obs => {
          ctx.save(); ctx.translate(obs.x, obs.y); ctx.rotate(obs.rotation);
          if (obs.type === 'DIVIDER') {
              ctx.fillStyle = currentTheme.bg; ctx.strokeStyle = currentTheme.primary; ctx.lineWidth = 4; ctx.shadowBlur = 30; ctx.shadowColor = currentTheme.primary;
              ctx.fillRect(-obs.width/2, -obs.height/2, obs.width, obs.height); ctx.strokeRect(-obs.width/2, -obs.height/2, obs.width, obs.height);
          } else if (obs.type === 'HOLE') {
              ctx.rotate(engine.current.frame * 0.1); const grd = ctx.createRadialGradient(0,0,0,0,0, obs.width/2);
              grd.addColorStop(0, '#000'); grd.addColorStop(0.8, currentTheme.bg); grd.addColorStop(1, 'transparent');
              ctx.fillStyle = grd; ctx.beginPath(); ctx.arc(0,0, obs.width/2, 0, Math.PI*2); ctx.fill();
          } else if (obs.type === 'BIT') {
              ctx.fillStyle = currentTheme.accent; ctx.shadowBlur = 20; ctx.shadowColor = currentTheme.primary;
              ctx.rotate(engine.current.frame * 0.15); ctx.fillRect(-12, -12, 24, 24); ctx.strokeRect(-16, -16, 32, 32);
          } else if (obs.type === 'DEBRIS') {
              ctx.fillStyle = currentTheme.secondary; ctx.globalAlpha = 0.8; ctx.beginPath();
              for(let i=0; i<obs.sides; i++) { const a = i*Math.PI*2/obs.sides; ctx.lineTo(Math.cos(a)*obs.width/2, Math.sin(a)*obs.width/2); }
              ctx.closePath(); ctx.fill(); ctx.stroke();
          } else {
              ctx.fillStyle = obs.type === 'GATE' ? currentTheme.secondary : currentTheme.primary;
              ctx.shadowBlur = 20; ctx.shadowColor = ctx.fillStyle as string;
              for(let j=0; j<2; j++) {
                ctx.globalAlpha = j === 0 ? 1 : 0.5; ctx.beginPath(); const ang = (Math.PI*2)/obs.sides; const r = (obs.width/2) * (j === 0 ? 1 : 0.7);
                for(let i=0; i<obs.sides; i++) { const px = r * Math.cos(i*ang); const py = r * Math.sin(i*ang); if (i===0) ctx.moveTo(px,py); else ctx.lineTo(px,py); }
                ctx.closePath(); j === 0 ? ctx.stroke() : ctx.fill();
              }
          }
          ctx.restore();
        });

        const scale = (w < 640 ? 0.4 : 0.6) * (slowActive ? 1.15 : 1.0);
        ctx.save(); ctx.translate(player.x, player.y);
        if (glitch > 0 && Math.random() > 0.5) ctx.translate((Math.random()-0.5)*20, 0);
        if (player.invuln > 0 && Math.floor(engine.current.frame / 4) % 2 === 0) ctx.globalAlpha = 0.2;
        ctx.rotate(player.tilt); drawDetailedShip(ctx, currentTheme, scale, isAutoPilot);
        if (shieldActive) {
            ctx.strokeStyle = currentTheme.primary; ctx.lineWidth = 4; ctx.shadowBlur = 30; ctx.beginPath(); ctx.arc(0, 0, 110, 0, Math.PI*2); ctx.stroke();
        }
        ctx.restore();

        projectiles.forEach(p => {
            if (p.type === 'BEAM') { ctx.fillStyle = currentTheme.secondary; ctx.globalAlpha = p.life * 0.8; ctx.shadowBlur = 50; ctx.shadowColor = currentTheme.primary; ctx.fillRect(p.x - 50, p.y - 1200, 100, 1200); }
            else { ctx.fillStyle = currentTheme.secondary; ctx.shadowBlur = 15; ctx.shadowColor = currentTheme.primary; ctx.fillRect(p.x-4, p.y-25, 8, 50); }
        });
        ctx.restore();
    };

    ctx.fillStyle = currentTheme.bg; ctx.fillRect(0, 0, w, h);
    
    if (Math.random() > 0.96 || flicker > 0.1) {
        const rgb = parseInt(currentTheme.primary.slice(1), 16);
        ctx.fillStyle = `rgba(${(rgb >> 16) & 255}, ${(rgb >> 8) & 255}, ${rgb & 255}, ${Math.random() * 0.05 * (flicker + 1)})`;
        ctx.fillRect(0, 0, w, h);
    }
    ctx.save();
    if (shake > 0.5) ctx.translate((Math.random()-0.5)*shake, (Math.random()-0.5)*shake);
    if (chromatic > 1) { renderContent(-chromatic, 'screen'); ctx.globalAlpha = 0.5; renderContent(chromatic, 'multiply'); }
    else renderContent();
    ctx.restore();
  }, [isAutoPilot, currentTheme, score]);

  useEffect(() => {
    const canvas = canvasRef.current; if (!canvas) return;
    const ctx = canvas.getContext('2d'); if (!ctx) return;
    const handleResize = () => { canvas.width = window.innerWidth; canvas.height = window.innerHeight; };
    window.addEventListener('resize', handleResize); handleResize();
    let anim: number;
    const loop = () => { if (gameState === GameState.PLAYING) update(); draw(ctx); anim = window.requestAnimationFrame(loop); };
    loop();
    return () => { window.removeEventListener('resize', handleResize); window.cancelAnimationFrame(anim); };
  }, [gameState, update, draw]);

  useEffect(() => { if (score > highScore) { setHighScore(score); localStorage.setItem('surge-high-score', score.toString()); } }, [score, highScore]);
  const selectTheme = (theme: Theme) => { setCurrentTheme(theme); localStorage.setItem('surge-theme', theme.id); };
  const handlePointerDown = () => { audio.init(); audio.resume(); audio.startMusic(); if (gameState === GameState.PLAYING && !isAutoPilot) fireProjectile(); };

  return (
    <div className="relative w-full h-screen overflow-hidden bg-black select-none touch-none font-orbitron text-white" onMouseDown={handlePointerDown} onTouchStart={handlePointerDown}>
      <canvas ref={canvasRef} className="w-full h-full" />
      {gameState === GameState.PLAYING && (
        <>
          <div className="absolute top-8 left-8 flex flex-col items-start pointer-events-none">
            <div className="text-7xl font-black italic tracking-tighter text-white drop-shadow-[0_0_20px_rgba(255,255,255,0.4)]" style={{ color: currentTheme.secondary }}>{score.toLocaleString()}</div>
            <div className="flex gap-3 mt-4">
              {[...Array(3)].map((_, i) => (
                <div key={i} className={`w-8 h-8 border-2 ${i < lives ? 'shadow-[0_0_15px_white]' : 'bg-transparent border-white/20'} rounded-full`} style={{ backgroundColor: i < lives ? currentTheme.secondary : 'transparent' }}></div>
              ))}
            </div>
            {isAutoPilot && (
               <div className="mt-6 flex items-center gap-3 animate-pulse">
                  <div className="w-3 h-3 rounded-full bg-white shadow-[0_0_15px_white]"></div>
                  <span className="text-xs font-black tracking-[0.3em] text-white">GOD MODE: ENGAGED</span>
               </div>
            )}
            {isCollapsing && (
               <div className="mt-6 flex items-center gap-3 animate-bounce">
                  <div className="w-3 h-3 bg-red-500 rounded-full shadow-[0_0_15px_red]"></div>
                  <span className="text-sm font-black tracking-[0.4em] text-red-500 uppercase">Structural Breach</span>
               </div>
            )}
          </div>
          <div className="absolute bottom-8 left-8 right-8 flex justify-between items-end pointer-events-none">
             <div className="flex flex-col gap-6">
                {abilities.map(a => (
                  <div key={a.id} className="flex items-center gap-5">
                     <div className={`w-14 h-14 flex items-center justify-center border-2 font-black text-2xl transition-all ${a.currentCooldown > 0 || energy < a.energyCost ? 'border-white/10 text-white/10' : 'border-white text-white bg-white/10 shadow-[0_0_15px_rgba(255,255,255,0.3)]'}`}>
                        {a.key}
                     </div>
                     <div className="flex flex-col">
                        <span className="text-xs font-black tracking-[0.2em]" style={{ color: currentTheme.primary }}>{a.name}</span>
                        <div className="w-36 h-1.5 bg-white/10 mt-2 rounded-full overflow-hidden">
                           <div className="h-full bg-white shadow-[0_0_10px_#fff] transition-all" style={{ width: `${a.currentCooldown > 0 ? (a.currentCooldown/a.cooldown)*100 : 100}%` }}></div>
                        </div>
                     </div>
                  </div>
                ))}
             </div>
             <div className="flex flex-col items-end">
                <span className="text-sm font-black tracking-[0.5em] mb-3" style={{ color: currentTheme.primary }}>STABILITY PROTOCOL</span>
                <div className="w-80 h-10 border-2 border-white/30 p-1.5 rounded-sm bg-black/40">
                   <div className="h-full shadow-[0_0_25px_white] transition-all" style={{ width: `${energy}%`, background: `linear-gradient(to right, ${currentTheme.primary}, ${currentTheme.secondary})` }}></div>
                </div>
             </div>
          </div>
        </>
      )}
      {gameState === GameState.MENU && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/85 backdrop-blur-md p-6 text-center">
          <h1 className="text-9xl font-black italic tracking-tighter mb-4 text-white">NEON<span style={{ color: currentTheme.primary }}>SURGE</span></h1>
          <p className="mb-8 tracking-[0.6em] uppercase font-bold animate-pulse" style={{ color: currentTheme.primary }}>HIGH VOLTAGE DRIFT PROTOCOL</p>
          <div className="flex gap-4 mb-10">
            {THEMES.map(t => (
               <button key={t.id} onClick={() => selectTheme(t)} className={`group flex flex-col items-center gap-2 p-2 border-2 transition-all ${currentTheme.id === t.id ? 'border-white bg-white/10 shadow-[0_0_20px_rgba(255,255,255,0.2)]' : 'border-white/10 hover:border-white/40'}`}>
                  <div className="w-12 h-12 flex items-center justify-center" style={{ background: t.primary }}><div className="w-6 h-6 bg-white rotate-45"></div></div>
                  <span className="text-[8px] font-black tracking-widest">{t.name}</span>
               </button>
            ))}
          </div>
          
          <div className="flex flex-col gap-6 mb-14 items-center">
            <button onClick={() => { audio.init(); audio.resume(); audio.startMusic(); initGame(); setGameState(GameState.PLAYING); }} className="px-28 py-10 bg-white text-black text-5xl font-black uppercase hover:bg-cyan-400 transition-all shadow-[0_0_60px_rgba(255,255,255,0.2)]">ENGAGE</button>
            <button onClick={() => setIsAutoPilot(!isAutoPilot)} className={`px-10 py-3 border-2 font-black transition-all tracking-[0.4em] uppercase ${isAutoPilot ? 'bg-white text-black border-white shadow-[0_0_20px_white]' : 'text-white/40 border-white/10 hover:border-white/40'}`}>
              God Mode: {isAutoPilot ? 'Active' : 'Standby'}
            </button>
          </div>

          <div className="grid grid-cols-4 gap-12 text-[10px] font-black tracking-widest text-white/40">
            <div className="flex flex-col gap-2"><span>[Q]</span><span>SHIELD</span></div>
            <div className="flex flex-col gap-2"><span>[E]</span><span>SLOW-MO</span></div>
            <div className="flex flex-col gap-2"><span>[R]</span><span>CANNON</span></div>
            <div className="flex flex-col gap-2" style={{ color: isAutoPilot ? '#fff' : currentTheme.primary }}><span>[V]</span><span>GOD PILOT</span></div>
          </div>
        </div>
      )}
      {gameState === GameState.GAMEOVER && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-red-950/95 backdrop-blur-3xl text-white p-6">
          <div className="text-3xl font-black mb-4 tracking-[1em] text-red-500 animate-pulse">CIRCUIT OVERLOAD</div>
          <h2 className="text-[12rem] font-black mb-20 leading-none drop-shadow-[0_0_50px_rgba(255,255,255,0.4)]">{score.toLocaleString()}</h2>
          <button onClick={() => { initGame(); setGameState(GameState.PLAYING); }} className="px-20 py-10 bg-white text-black text-3xl font-black uppercase hover:scale-110 transition-transform">REBOOT CORE</button>
        </div>
      )}
    </div>
  );
};
export default App;
