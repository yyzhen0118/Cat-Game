import React, { useRef, useEffect, useState, useCallback } from 'react';
import Joystick from './components/Joystick';
import { Entity, EntityType, GameState, JoystickOutput, Particle, Vector2 } from './types';
import { COLORS, GRAVITY, JUMP_FORCE, MOVE_SPEED, FRICTION, TERMINAL_VELOCITY, PROJECTILE_SPEED, OWNER_SPEED, DOG_SPEED, WORLD_HEIGHT } from './constants';

const App: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [gameState, setGameState] = useState<GameState['status']>('START');
  const [score, setScore] = useState(0);

  // Mutable game state ref to avoid React render loop lag
  const stateRef = useRef<GameState>({
    player: {
      id: 'player', type: EntityType.PLAYER,
      pos: { x: 100, y: WORLD_HEIGHT - 100 }, size: { width: 50, height: 40 },
      vel: { x: 0, y: 0 }, color: COLORS.catBody, isGrounded: false, facingRight: true, health: 100
    },
    owner: {
      id: 'owner', type: EntityType.ENEMY,
      pos: { x: -300, y: WORLD_HEIGHT - 160 }, size: { width: 60, height: 120 },
      vel: { x: 0, y: 0 }, color: COLORS.owner, health: 500, isGrounded: false
    },
    dogs: [],
    platforms: [],
    projectiles: [],
    particles: [],
    status: 'START',
    cameraX: 0,
    score: 0
  });

  const inputsRef = useRef({
    leftStick: { x: 0, y: 0, active: false },
    rightStick: { x: 0, y: 0, active: false, lastShot: 0 }
  });

  const keysRef = useRef<{ [key: string]: boolean }>({});

  // --- Input Listeners ---
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      keysRef.current[e.code] = true;
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      keysRef.current[e.code] = false;
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  // --- Level Generation ---
  const initLevel = () => {
    const platforms: Entity[] = [];
    const floorY = WORLD_HEIGHT - 40;

    // --- Floor Segments (with Holes) ---
    
    // Segment 1: Start Area (-400 to 1000)
    platforms.push({
        id: 'floor-1', type: EntityType.PLATFORM,
        pos: { x: -400, y: floorY }, size: { width: 1400, height: 40 },
        vel: { x: 0, y: 0 }, color: COLORS.furniture.floor, label: 'Floor'
    });

    // Hole 1: 1000 to 1150 (150px gap)

    // Segment 2: Middle Area (1150 to 2050)
    platforms.push({
        id: 'floor-2', type: EntityType.PLATFORM,
        pos: { x: 1150, y: floorY }, size: { width: 900, height: 40 },
        vel: { x: 0, y: 0 }, color: COLORS.furniture.floor, label: 'Floor'
    });

    // Hole 2: 2050 to 2250 (200px gap)

    // Segment 3: End Area (2250 to End)
    platforms.push({
        id: 'floor-3', type: EntityType.PLATFORM,
        pos: { x: 2250, y: floorY }, size: { width: 1000, height: 40 },
        vel: { x: 0, y: 0 }, color: COLORS.furniture.floor, label: 'Floor'
    });


    // --- Furniture ---
    // Bed (Segment 1)
    platforms.push({
        id: 'bed', type: EntityType.PLATFORM,
        pos: { x: 400, y: floorY - 80 }, size: { width: 140, height: 80 },
        vel: {x:0, y:0}, color: COLORS.furniture.bed, label: 'Bed'
    });
    // Sofa (Segment 1)
    platforms.push({
        id: 'sofa', type: EntityType.PLATFORM,
        pos: { x: 800, y: floorY - 60 }, size: { width: 120, height: 60 },
        vel: {x:0, y:0}, color: COLORS.furniture.sofa, label: 'Sofa'
    });
    // Table (Segment 2)
    platforms.push({
        id: 'table', type: EntityType.PLATFORM,
        pos: { x: 1200, y: floorY - 100 }, size: { width: 100, height: 100 },
        vel: {x:0, y:0}, color: COLORS.furniture.table, label: 'Table'
    });
    // Litter Box (Segment 2)
    platforms.push({
        id: 'litter', type: EntityType.PLATFORM,
        pos: { x: 1500, y: floorY - 30 }, size: { width: 60, height: 30 },
        vel: {x:0, y:0}, color: COLORS.furniture.litter, label: 'Litter'
    });
    // High Shelf (Segment 2 - Floating)
    platforms.push({
        id: 'shelf', type: EntityType.PLATFORM,
        pos: { x: 1700, y: floorY - 200 }, size: { width: 200, height: 20 },
        vel: {x:0, y:0}, color: COLORS.furniture.table, label: 'Shelf'
    });
    // Table 2 (Segment 3)
    platforms.push({
      id: 'table2', type: EntityType.PLATFORM,
      pos: { x: 2350, y: floorY - 80 }, size: { width: 150, height: 80 },
      vel: {x:0, y:0}, color: COLORS.furniture.table, label: 'Table'
    });


    // Goal (Segment 3)
    platforms.push({
        id: 'goal', type: EntityType.GOAL,
        pos: { x: 2900, y: floorY - 200 }, size: { width: 60, height: 200 },
        vel: {x:0, y:0}, color: '#10b981', label: 'Door' // Green
    });

    // --- Spawn Dogs ---
    const dogSpawns = [
        { x: 600, y: floorY - 60 },    // Floor 1
        { x: 900, y: floorY - 100 },   // Floor 1 (on sofa area)
        { x: 1300, y: floorY - 140 },  // Floor 2 (on table)
        { x: 1700, y: floorY - 60 },   // Floor 2
        { x: 2400, y: floorY - 120 },  // Floor 3
        { x: 2700, y: floorY - 60 }    // Floor 3
    ];
    
    const dogs: Entity[] = dogSpawns.map((spawn, i) => ({
        id: `dog-${i}`,
        type: EntityType.ENEMY,
        pos: { x: spawn.x, y: spawn.y },
        size: { width: 50, height: 40 },
        vel: { x: 0, y: 0 },
        color: COLORS.dog,
        health: 1,
        label: 'Dog',
        facingRight: false,
        isGrounded: false
    }));

    stateRef.current.platforms = platforms;
    stateRef.current.dogs = dogs;
    stateRef.current.player.pos = { x: 100, y: floorY - 60 };
    stateRef.current.player.vel = { x: 0, y: 0 };
    stateRef.current.owner.pos = { x: -300, y: floorY - 120 };
    stateRef.current.owner.vel = { x: 0, y: 0 };
    stateRef.current.projectiles = [];
    stateRef.current.particles = [];
    stateRef.current.score = 0;
    setScore(0);
  };

  // --- Physics & Logic ---
  const update = useCallback((dt: number) => {
    const state = stateRef.current;
    if (state.status !== 'PLAYING') return;

    const { player, owner, dogs, platforms, projectiles } = state;
    const inputs = inputsRef.current;
    const keys = keysRef.current;

    // 1. Player Movement (Joystick + Keyboard)
    // Keyboard overrides
    let moveX = inputs.leftStick.active ? inputs.leftStick.x : 0;
    let moveY = inputs.leftStick.active ? inputs.leftStick.y : 0;

    if (keys['KeyA']) moveX = -1;
    if (keys['KeyD']) moveX = 1;
    if (keys['KeyW']) moveY = -1; // Jump threshold
    if (keys['KeyS']) moveY = 1;  // Crouch threshold

    const isMoving = inputs.leftStick.active || keys['KeyA'] || keys['KeyD'] || keys['KeyW'] || keys['KeyS'];

    if (isMoving) {
        player.vel.x += moveX * 1.5; // Acceleration
        // Jump
        if (moveY < -0.6 && player.isGrounded) {
            player.vel.y = JUMP_FORCE;
            player.isGrounded = false;
        }
        // Crouch (Visual mainly, or fast fall)
        if (moveY > 0.6 && !player.isGrounded) {
             player.vel.y += 1;
        }
    }

    // Friction & Gravity
    player.vel.x *= FRICTION;
    player.vel.y += GRAVITY;

    // Terminal velocity
    if (Math.abs(player.vel.x) > MOVE_SPEED) player.vel.x = Math.sign(player.vel.x) * MOVE_SPEED;
    if (player.vel.y > TERMINAL_VELOCITY) player.vel.y = TERMINAL_VELOCITY;

    // Facing direction
    if (Math.abs(player.vel.x) > 0.1) {
        player.facingRight = player.vel.x > 0;
    }

    // 2. Shooting (Joystick + Space)
    const now = Date.now();
    const isSpacePressed = keys['Space'];
    
    let shootActive = inputs.rightStick.active;
    let shootAngle = Math.atan2(inputs.rightStick.y, inputs.rightStick.x);

    // If space is pressed, override/activate shooting straight ahead
    if (isSpacePressed) {
        shootActive = true;
        shootAngle = player.facingRight ? 0 : Math.PI; // 0 is Right, PI is Left
    }

    if (shootActive && now - inputs.rightStick.lastShot > 300) {
        // Create projectile
        projectiles.push({
            id: `proj-${now}`,
            type: EntityType.PROJECTILE,
            pos: { x: player.pos.x + player.size.width/2, y: player.pos.y + player.size.height/2 },
            size: { width: 15, height: 15 },
            vel: { x: Math.cos(shootAngle) * PROJECTILE_SPEED, y: Math.sin(shootAngle) * PROJECTILE_SPEED },
            color: COLORS.projectile
        });
        inputs.rightStick.lastShot = now;
    }

    // 3. Projectile Physics
    for (let i = projectiles.length - 1; i >= 0; i--) {
        const p = projectiles[i];
        p.pos.x += p.vel.x;
        p.pos.y += p.vel.y;
        p.life = (p.life || 0) + 1;

        // Cleanup
        if (p.life && p.life > 100) {
            projectiles.splice(i, 1);
            continue;
        }

        // Collision with Owner (Invincible but Pushable)
        if (checkCollision(p, owner)) {
            owner.pos.x -= 30; // Knockback
            owner.vel.x = -5; // Temporary stun velocity
            projectiles.splice(i, 1);
            spawnParticles(p.pos, COLORS.owner, 5);
            state.score += 10;
            setScore(state.score);
            continue;
        }

        // Collision with Dogs
        let dogHit = false;
        for (let j = dogs.length - 1; j >= 0; j--) {
            if (checkCollision(p, dogs[j])) {
                // Kill dog (1 hit)
                const deadDog = dogs[j];
                spawnParticles({x: deadDog.pos.x + deadDog.size.width/2, y: deadDog.pos.y + deadDog.size.height/2}, COLORS.dog, 10);
                dogs.splice(j, 1);
                dogHit = true;
                state.score += 50;
                setScore(state.score);
                break; 
            }
        }
        if (dogHit) {
            projectiles.splice(i, 1);
            continue;
        }
    }

    // 4. Owner AI (Chase + Leap)
    const distToPlayer = player.pos.x - owner.pos.x;
    const dirToPlayer = Math.sign(distToPlayer);

    // Movement Logic
    if (Math.abs(distToPlayer) > 50) {
        // Sprint/Boost in air to clear gaps
        const speed = owner.isGrounded ? OWNER_SPEED : OWNER_SPEED * 2.5;
        owner.vel.x = dirToPlayer * speed;
    } else {
        owner.vel.x = 0;
    }

    // Hole Detection & Leaping
    if (owner.isGrounded) {
        // Look ahead for gaps
        const lookAheadDist = 80;
        // Check ahead of where we are moving
        const checkX = owner.pos.x + (dirToPlayer * lookAheadDist) + (owner.size.width / 2); 
        // Point check slightly below feet level
        const checkY = owner.pos.y + owner.size.height + 20; 
        
        let groundAhead = false;
        for(const p of platforms) {
            if (p.type === EntityType.GOAL) continue;
            // Simple point-in-rect check
            if (checkX >= p.pos.x && checkX <= p.pos.x + p.size.width &&
                checkY >= p.pos.y && checkY <= p.pos.y + p.size.height + 40) {
                groundAhead = true;
                break;
            }
        }

        if (!groundAhead) {
            // No ground ahead! Jump!
            owner.vel.y = JUMP_FORCE * 1.2; // Powerful leap
            owner.isGrounded = false;
        }
    }

    owner.vel.y += GRAVITY;
    owner.pos.x += owner.vel.x;
    owner.pos.y += owner.vel.y;

    resolveEntityEnvironment(owner, platforms);

    // Respawn Owner if they somehow fell (Invincible fallback)
    if (owner.pos.y > WORLD_HEIGHT + 100) {
        owner.pos.x = player.pos.x - 400; // Respawn behind player
        owner.pos.y = player.pos.y - 200; // Drop from sky
        owner.vel.y = 0;
        owner.vel.x = 0;
    }

    // Owner Player Collision
    if (checkCollision(player, owner)) {
        state.status = 'LOST';
        setGameState('LOST');
    }

    // 5. Dog AI
    for (let i = dogs.length - 1; i >= 0; i--) {
        const dog = dogs[i];
        dog.vel.y += GRAVITY;

        // Move towards player if close enough
        const dist = player.pos.x - dog.pos.x;
        if (Math.abs(dist) < 500 && Math.abs(dist) > 10) {
            dog.vel.x = Math.sign(dist) * DOG_SPEED;
            dog.facingRight = dog.vel.x > 0;
        } else {
            dog.vel.x = 0;
        }

        dog.pos.x += dog.vel.x;
        dog.pos.y += dog.vel.y;
        
        resolveEntityEnvironment(dog, platforms);

        // Check if dog fell in hole
        if (dog.pos.y > WORLD_HEIGHT + 200) {
            dogs.splice(i, 1);
            continue;
        }

        // Check collision with player
        if (checkCollision(player, dog)) {
            state.status = 'LOST';
            setGameState('LOST');
        }
    }


    // 6. Player Environment Collision
    player.pos.x += player.vel.x;
    checkHorizontalCollisions(player, platforms);
    
    player.pos.y += player.vel.y;
    player.isGrounded = false;
    checkVerticalCollisions(player, platforms);

    // 7. Game Over / Win Conditions
    
    // Check Goal
    const goal = platforms.find(p => p.type === EntityType.GOAL);
    if (goal && checkCollision(player, goal)) {
        state.status = 'WON';
        setGameState('WON');
    }

    // Fall off world (Holes)
    if (player.pos.y > WORLD_HEIGHT + 100) {
        state.status = 'LOST';
        setGameState('LOST');
    }

    // 8. Camera Follow
    const targetCamX = player.pos.x - window.innerWidth / 3;
    state.cameraX += (targetCamX - state.cameraX) * 0.1;

    // 9. Particles
    for (let i = state.particles.length - 1; i >= 0; i--) {
        const part = state.particles[i];
        part.pos.x += part.vel.x;
        part.pos.y += part.vel.y;
        part.life -= 1;
        if (part.life <= 0) state.particles.splice(i, 1);
    }

  }, []);

  // --- Collision Helpers ---
  const checkCollision = (a: Entity, b: Entity) => {
    return (
        a.pos.x < b.pos.x + b.size.width &&
        a.pos.x + a.size.width > b.pos.x &&
        a.pos.y < b.pos.y + b.size.height &&
        a.pos.y + a.size.height > b.pos.y
    );
  };

  const resolveEntityEnvironment = (entity: Entity, platforms: Entity[]) => {
      // Reset grounded state for this frame (assumed airborne until collision proves otherwise)
      entity.isGrounded = false;
      
      for (const plat of platforms) {
          if (plat.type === EntityType.GOAL) continue;
          if (checkCollision(entity, plat)) {
               // Check vertical landing logic
               // If falling (vel.y >= 0) and feet are near the top surface
               const feetY = entity.pos.y + entity.size.height;
               const platTop = plat.pos.y;
               
               // Tolerance for collision depth
               if (entity.vel.y >= 0 && feetY - entity.vel.y <= platTop + 15) {
                   entity.pos.y = platTop - entity.size.height;
                   entity.vel.y = 0;
                   entity.isGrounded = true;
               }
          }
      }
  }

  const checkHorizontalCollisions = (entity: Entity, platforms: Entity[]) => {
      for (const plat of platforms) {
          if(plat.type === EntityType.GOAL) continue;
          if (checkCollision(entity, plat)) {
             if (entity.vel.x > 0) {
                 entity.pos.x = plat.pos.x - entity.size.width;
             } else if (entity.vel.x < 0) {
                 entity.pos.x = plat.pos.x + plat.size.width;
             }
             entity.vel.x = 0;
          }
      }
  };

  const checkVerticalCollisions = (entity: Entity, platforms: Entity[]) => {
      for (const plat of platforms) {
          if(plat.type === EntityType.GOAL) continue;
          if (checkCollision(entity, plat)) {
             if (entity.vel.y > 0) { // Falling
                 entity.pos.y = plat.pos.y - entity.size.height;
                 entity.isGrounded = true;
                 entity.vel.y = 0;
             } else if (entity.vel.y < 0) { // Jumping up into
                 entity.pos.y = plat.pos.y + plat.size.height;
                 entity.vel.y = 0;
             }
          }
      }
  };

  const spawnParticles = (pos: Vector2, color: string, count: number) => {
      for(let i=0; i<count; i++) {
          stateRef.current.particles.push({
              id: Math.random().toString(),
              pos: { ...pos },
              vel: { x: (Math.random() - 0.5) * 10, y: (Math.random() - 0.5) * 10 },
              life: 30 + Math.random() * 20,
              color: color,
              size: 2 + Math.random() * 4
          });
      }
  };


  // --- Rendering ---
  const draw = useCallback((ctx: CanvasRenderingContext2D) => {
    const state = stateRef.current;
    const width = ctx.canvas.width;
    const height = ctx.canvas.height;

    // Clear
    ctx.clearRect(0, 0, width, height);
    
    // Camera Transform
    ctx.save();
    ctx.translate(-state.cameraX, 0);

    // Draw Platforms
    state.platforms.forEach(p => {
        ctx.fillStyle = p.color;
        // Rounded corners for furniture
        if (p.label !== 'Floor' && p.type !== EntityType.GOAL) {
             roundRect(ctx, p.pos.x, p.pos.y, p.size.width, p.size.height, 10);
             ctx.fill();
             // Detail lines to look like furniture
             ctx.fillStyle = 'rgba(0,0,0,0.1)';
             ctx.fillRect(p.pos.x + 5, p.pos.y + p.size.height - 10, 5, 10); // leg
             ctx.fillRect(p.pos.x + p.size.width - 10, p.pos.y + p.size.height - 10, 5, 10); // leg
        } else if (p.type === EntityType.GOAL) {
             ctx.fillStyle = p.color;
             ctx.fillRect(p.pos.x, p.pos.y, p.size.width, p.size.height);
             ctx.fillStyle = '#fff';
             ctx.font = '20px Arial';
             ctx.fillText('EXIT', p.pos.x + 5, p.pos.y + 100);
        } else {
             ctx.fillRect(p.pos.x, p.pos.y, p.size.width, p.size.height);
        }
    });

    // Draw Owner (Villain)
    const owner = state.owner;
    ctx.fillStyle = owner.color;
    // Simple shape
    ctx.beginPath();
    ctx.roundRect(owner.pos.x, owner.pos.y, owner.size.width, owner.size.height, 5);
    ctx.fill();
    // Eyes
    ctx.fillStyle = 'white';
    ctx.beginPath();
    ctx.arc(owner.pos.x + 15, owner.pos.y + 30, 8, 0, Math.PI * 2);
    ctx.arc(owner.pos.x + 45, owner.pos.y + 30, 8, 0, Math.PI * 2);
    ctx.fill();
    // Angry eyebrows
    ctx.strokeStyle = 'black';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(owner.pos.x + 10, owner.pos.y + 20);
    ctx.lineTo(owner.pos.x + 25, owner.pos.y + 30);
    ctx.moveTo(owner.pos.x + 50, owner.pos.y + 30);
    ctx.lineTo(owner.pos.x + 35, owner.pos.y + 20);
    ctx.stroke();

    // Draw Dogs
    state.dogs.forEach(dog => {
        ctx.fillStyle = dog.color;
        ctx.beginPath();
        // Dog body
        const dx = dog.pos.x;
        const dy = dog.pos.y;
        const dw = dog.size.width;
        const dh = dog.size.height;
        
        // Body
        ctx.roundRect(dx, dy + 10, dw, dh - 10, 5);
        ctx.fill();

        // Head
        ctx.beginPath();
        const headX = dog.facingRight ? dx + dw - 20 : dx;
        ctx.roundRect(headX, dy, 20, 20, 4);
        ctx.fill();

        // Ears (Floppy)
        ctx.fillStyle = '#5c3609'; // Darker brown
        ctx.beginPath();
        const earX = dog.facingRight ? headX + 10 : headX + 10;
        ctx.ellipse(earX, dy + 5, 4, 8, dog.facingRight ? -0.2 : 0.2, 0, Math.PI*2);
        ctx.fill();
        
        // Eyes
        ctx.fillStyle = 'white';
        ctx.beginPath();
        const eyeDX = dog.facingRight ? headX + 12 : headX + 4;
        ctx.arc(eyeDX, dy + 8, 3, 0, Math.PI*2);
        ctx.fill();
        ctx.fillStyle = 'black';
        ctx.beginPath();
        ctx.arc(eyeDX + (dog.facingRight?1:-1), dy + 8, 1, 0, Math.PI*2);
        ctx.fill();
    });

    // Draw Player (Cat)
    const player = state.player;
    const px = player.pos.x;
    const py = player.pos.y;
    const pw = player.size.width;
    const ph = player.size.height;
    
    // Body
    ctx.fillStyle = player.color;
    ctx.beginPath();
    ctx.ellipse(px + pw/2, py + ph/2, pw/2, ph/2, 0, 0, Math.PI * 2);
    ctx.fill();
    
    // Ears
    ctx.fillStyle = COLORS.catBlack; // Calico spot
    ctx.beginPath();
    const earOffset = player.facingRight ? 5 : -5;
    ctx.moveTo(px + pw/2 + earOffset, py + 5);
    ctx.lineTo(px + pw/2 + earOffset + 10, py - 10);
    ctx.lineTo(px + pw/2 + earOffset + 20, py + 5);
    ctx.fill();

    ctx.fillStyle = COLORS.catWhite; // Other ear
    ctx.beginPath();
    ctx.moveTo(px + pw/2 - earOffset - 20, py + 5);
    ctx.moveTo(px + pw/2 - earOffset - 10, py - 10);
    ctx.moveTo(px + pw/2 - earOffset, py + 5);
    ctx.fill();

    // Tail
    ctx.strokeStyle = COLORS.catBody;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(player.facingRight ? px : px + pw, py + ph/2);
    ctx.quadraticCurveTo(player.facingRight ? px - 20 : px + pw + 20, py, player.facingRight ? px - 10 : px + pw + 10, py - 20);
    ctx.stroke();

    // Eyes
    ctx.fillStyle = 'black';
    const eyeX = player.facingRight ? px + pw - 15 : px + 15;
    ctx.beginPath();
    ctx.arc(eyeX, py + 15, 3, 0, Math.PI*2);
    ctx.fill();

    // Draw Projectiles
    ctx.fillStyle = COLORS.projectile;
    state.projectiles.forEach(proj => {
        ctx.beginPath();
        ctx.arc(proj.pos.x, proj.pos.y, proj.size.width/2, 0, Math.PI * 2);
        ctx.fill();
    });

    // Draw Particles
    state.particles.forEach(part => {
        ctx.fillStyle = part.color;
        ctx.globalAlpha = part.life / 30;
        ctx.beginPath();
        ctx.arc(part.pos.x, part.pos.y, part.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
    });

    ctx.restore();
  }, []);

  const roundRect = (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) => {
    if (w < 2 * r) r = w / 2;
    if (h < 2 * r) r = h / 2;
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  // --- Game Loop ---
  useEffect(() => {
    let animationFrameId: number;
    let lastTime = performance.now();

    const loop = (time: number) => {
      const dt = (time - lastTime) / 16.67; // Normalize to ~60fps
      lastTime = time;

      update(dt);

      if (canvasRef.current) {
        const ctx = canvasRef.current.getContext('2d');
        if (ctx) draw(ctx);
      }

      animationFrameId = requestAnimationFrame(loop);
    };

    if (gameState === 'PLAYING') {
        animationFrameId = requestAnimationFrame(loop);
    } else {
        // Draw one frame to show bg even if paused/stopped
        if (canvasRef.current) {
             const ctx = canvasRef.current.getContext('2d');
             if (ctx) draw(ctx);
        }
    }

    return () => cancelAnimationFrame(animationFrameId);
  }, [gameState, draw, update]);

  // Handle Window Resize
  useEffect(() => {
    const handleResize = () => {
      if (canvasRef.current) {
        canvasRef.current.width = window.innerWidth;
        canvasRef.current.height = WORLD_HEIGHT; // Fixed world height, scalable width
      }
    };
    window.addEventListener('resize', handleResize);
    handleResize();
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const startGame = () => {
      initLevel();
      setGameState('PLAYING');
      stateRef.current.status = 'PLAYING';
  };

  const handleLeftInput = useCallback((out: JoystickOutput) => {
      inputsRef.current.leftStick = { ...inputsRef.current.leftStick, ...out };
  }, []);

  const handleRightInput = useCallback((out: JoystickOutput) => {
      inputsRef.current.rightStick = { ...inputsRef.current.rightStick, ...out };
  }, []);

  return (
    <div className="relative w-full h-screen bg-amber-100 overflow-hidden flex flex-col items-center justify-center font-sans">
      
      {/* Game Canvas */}
      <canvas
        ref={canvasRef}
        className="block shadow-lg bg-sky-100" // Sky background
        style={{ width: '100%', height: '100%', maxHeight: '600px', objectFit: 'contain' }}
      />

      {/* UI Overlay */}
      <div className="absolute top-4 left-4 text-gray-800 font-bold text-xl drop-shadow-md">
        Score: {score}
      </div>

      {gameState === 'START' && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/50 backdrop-blur-sm z-50">
          <div className="bg-white p-8 rounded-2xl shadow-2xl text-center max-w-md">
            <h1 className="text-4xl font-extrabold text-orange-500 mb-4">Purr-fect Escape</h1>
            <p className="text-gray-600 mb-6 text-lg">
              Help the calico cat escape! <br/>
              Watch out for the invincible owner and his dogs!
            </p>
            <div className="flex gap-4 justify-center text-sm text-gray-500 mb-6">
                <div className="flex flex-col items-center">
                    <div className="w-10 h-10 rounded-full border-2 border-gray-300 mb-1 flex items-center justify-center text-xs bg-gray-50 font-semibold">Touch</div>
                    <span>Left Stick: Move</span>
                </div>
                 <div className="flex flex-col items-center">
                    <div className="w-10 h-10 rounded-full border-2 border-gray-300 mb-1 flex items-center justify-center text-xs bg-gray-50 font-semibold">Touch</div>
                    <span>Right Stick: Shoot</span>
                </div>
            </div>
            <div className="flex gap-4 justify-center text-sm text-gray-500 mb-6">
                 <div className="flex flex-col items-center">
                     <div className="px-3 py-1 rounded-lg border-2 border-gray-300 mb-1 font-mono font-bold bg-gray-100 text-xs">W A S D</div>
                     <span>Keyboard Move</span>
                 </div>
                 <div className="flex flex-col items-center">
                     <div className="px-3 py-1 rounded-lg border-2 border-gray-300 mb-1 font-mono font-bold bg-gray-100 text-xs">SPACE</div>
                     <span>Keyboard Shoot</span>
                 </div>
            </div>
            <button
              onClick={startGame}
              className="px-8 py-4 bg-orange-500 hover:bg-orange-600 text-white font-bold rounded-full text-xl transition-transform transform hover:scale-105 active:scale-95 shadow-lg"
            >
              Start Escape
            </button>
          </div>
        </div>
      )}

      {gameState === 'WON' && (
        <div className="absolute inset-0 flex items-center justify-center bg-green-900/80 backdrop-blur-sm z-50">
           <div className="bg-white p-8 rounded-2xl shadow-2xl text-center animate-bounce">
            <h1 className="text-4xl font-extrabold text-green-600 mb-4">Freedom!</h1>
            <p className="text-gray-600 mb-6">You successfully escaped the house!</p>
            <p className="text-2xl font-bold mb-6">Final Score: {score}</p>
            <button
              onClick={startGame}
              className="px-6 py-3 bg-green-500 text-white font-bold rounded-lg shadow-lg hover:bg-green-600"
            >
              Play Again
            </button>
          </div>
        </div>
      )}

      {gameState === 'LOST' && (
        <div className="absolute inset-0 flex items-center justify-center bg-red-900/80 backdrop-blur-sm z-50">
           <div className="bg-white p-8 rounded-2xl shadow-2xl text-center">
            <h1 className="text-4xl font-extrabold text-red-600 mb-4">Caught!</h1>
            <p className="text-gray-600 mb-6">You were caught by the owner, his dogs, or fell into a hole.</p>
            <button
              onClick={startGame}
              className="px-6 py-3 bg-red-500 text-white font-bold rounded-lg shadow-lg hover:bg-red-600"
            >
              Try Again
            </button>
          </div>
        </div>
      )}

      {/* Controls - Only show when playing */}
      {gameState === 'PLAYING' && (
        <>
          <Joystick side="left" onInput={handleLeftInput} className="z-40" />
          <Joystick side="right" onInput={handleRightInput} className="z-40" />
        </>
      )}
    </div>
  );
};

export default App;