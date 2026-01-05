// Game State
let scene, camera, renderer, avatar, glowEffect;
let maduroBalance = 0;
let clickCount = 0;
let walletConnected = false;
let isJumping = false;
let modelLoaded = false;
let carModel = null;

// Shop System
let shopItems = [
    { id: 'shirt1', name: 'Cool T-Shirt', price: 50, type: 'shirt', color: '#FF6B6B', owned: false, equipped: false, icon: '👕' },
    { id: 'shirt2', name: 'Polo Shirt', price: 75, type: 'shirt', color: '#4ECDC4', owned: false, equipped: false, icon: '🎽' },
    { id: 'shirt3', name: 'Hoodie', price: 100, type: 'shirt', color: '#45B7D1', owned: false, equipped: false, icon: '🧥' },
    { id: 'bag1', name: 'Backpack', price: 60, type: 'bag', color: '#96CEB4', owned: false, equipped: false, icon: '🎒' },
    { id: 'bag2', name: 'Messenger Bag', price: 80, type: 'bag', color: '#FFEAA7', owned: false, equipped: false, icon: '👜' },
    { id: 'hat1', name: 'Cap', price: 40, type: 'hat', color: '#DDA0DD', owned: false, equipped: false, icon: '🧢' },
    { id: 'hat2', name: 'Beanie', price: 45, type: 'hat', color: '#98D8C8', owned: false, equipped: false, icon: '🎩' }
];
let equippedItems = { shirt: null, bag: null, hat: null };

// Sound effect (using Web Audio API)
const audioContext = new (window.AudioContext || window.webkitAudioContext)();

function playJumpSound() {
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();
    
    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);
    
    oscillator.frequency.setValueAtTime(400, audioContext.currentTime);
    oscillator.frequency.exponentialRampToValueAtTime(600, audioContext.currentTime + 0.1);
    
    gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.2);
    
    oscillator.start(audioContext.currentTime);
    oscillator.stop(audioContext.currentTime + 0.2);
}

// Initialize Three.js Scene
function initScene() {
    // Scene setup
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x87CEEB); // Sky blue background
    
    // Camera setup
    camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
    camera.position.z = 5;
    
    // Renderer setup
    renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true;
    document.getElementById('canvas-container').appendChild(renderer.domElement);
    
    // Ground plane (parking lot)
    const groundGeometry = new THREE.PlaneGeometry(50, 50);
    const groundMaterial = new THREE.MeshLambertMaterial({ 
        color: 0x333333, // Dark gray asphalt
        transparent: true,
        opacity: 0.9
    });
    const ground = new THREE.Mesh(groundGeometry, groundMaterial);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -2;
    ground.receiveShadow = true;
    scene.add(ground);
    
    // Lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, 1.5); // Brighter ambient light
    scene.add(ambientLight);
    
    const directionalLight = new THREE.DirectionalLight(0xffffff, 1.2); // Stronger directional light
    directionalLight.position.set(5, 10, 5); // Higher position for better illumination
    directionalLight.castShadow = true;
    scene.add(directionalLight);
    
    const pointLight = new THREE.PointLight(0x9333ea, 0.8, 50); // Adjusted point light
    pointLight.position.set(0, 5, 3);
    scene.add(pointLight);
    
    // Parking lines
    const lineMaterial = new THREE.LineBasicMaterial({ color: 0xFFFFFF, linewidth: 2 });
    
    // Create parking lines
    for (let i = -20; i <= 20; i += 5) {
        const points = [];
        points.push(new THREE.Vector3(i, -1.99, -20));
        points.push(new THREE.Vector3(i, -1.99, 20));
        const lineGeometry = new THREE.BufferGeometry().setFromPoints(points);
        const line = new THREE.Line(lineGeometry, lineMaterial);
        scene.add(line);
    }
    
    for (let i = -20; i <= 20; i += 5) {
        const points = [];
        points.push(new THREE.Vector3(-20, -1.99, i));
        points.push(new THREE.Vector3(20, -1.99, i));
        const lineGeometry = new THREE.BufferGeometry().setFromPoints(points);
        const line = new THREE.Line(lineGeometry, lineMaterial);
        scene.add(line);
    }
    
    // Load 3D Model
    loadCharacterModel();
    
    // Load Car Model
    loadCarModel();
    
    // Add floating particles around the avatar
    const particlesGeometry = new THREE.BufferGeometry();
    const particlesCount = 50;
    const posArray = new Float32Array(particlesCount * 3);
    
    for(let i = 0; i < particlesCount * 3; i++) {
        posArray[i] = (Math.random() - 0.5) * 5;
    }
    
    particlesGeometry.setAttribute('position', new THREE.BufferAttribute(posArray, 3));
    const particlesMaterial = new THREE.PointsMaterial({
        size: 0.02,
        color: 0x9333ea,
        transparent: true,
        opacity: 0.8
    });
    
    const particlesMesh = new THREE.Points(particlesGeometry, particlesMaterial);
    scene.add(particlesMesh);
    
    // Raycaster for click detection
    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2();
    
    renderer.domElement.addEventListener('click', (event) => {
        mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
        mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;
        
        raycaster.setFromCamera(mouse, camera);
        if (avatar) {
            const intersects = raycaster.intersectObject(avatar, true);
            
            if (intersects.length > 0 && !isJumping) {
                onAvatarClick();
            }
        }
    });

    // Add mouse move event for rotation
    let isDragging = false;
    let previousMousePosition = { x: 0, y: 0 };

    renderer.domElement.addEventListener('mousedown', (event) => {
        isDragging = true;
        previousMousePosition = {
            x: event.clientX,
            y: event.clientY
        };
    });

    renderer.domElement.addEventListener('mousemove', (event) => {
        if (!isDragging || isJumping) return; // Don't rotate if jumping

        const deltaMove = {
            x: event.clientX - previousMousePosition.x,
            y: event.clientY - previousMousePosition.y
        };

        if (avatar) {
            avatar.rotation.y += deltaMove.x * 0.01;
            // Remove up/down rotation
            // avatar.rotation.x += deltaMove.y * 0.01;
        }

        // Rotate car with avatar
        if (carModel) {
            carModel.rotation.y += deltaMove.x * 0.01;
        }

        previousMousePosition = {
            x: event.clientX,
            y: event.clientY
        };
    });

    renderer.domElement.addEventListener('mouseup', () => {
        isDragging = false;
    });

    renderer.domElement.addEventListener('mouseleave', () => {
        isDragging = false;
    });

    // Add wheel event for zoom
    renderer.domElement.addEventListener('wheel', (event) => {
        event.preventDefault();
        
        const zoomSpeed = 0.1;
        const minZoom = 2;
        const maxZoom = 10;
        
        if (event.deltaY < 0) {
            // Zoom in
            camera.position.z = Math.max(minZoom, camera.position.z - zoomSpeed);
        } else {
            // Zoom out
            camera.position.z = Math.min(maxZoom, camera.position.z + zoomSpeed);
        }
    });
}

// Load 3D Character Model
function loadCharacterModel() {
    const loader = new THREE.GLTFLoader();
    
    loader.load(
        'cartoon_boy_character.glb',
        function (gltf) {
            avatar = gltf.scene;
            
            // Scale and center the model
            const box = new THREE.Box3().setFromObject(avatar);
            const center = box.getCenter(new THREE.Vector3());
            const size = box.getSize(new THREE.Vector3());
            
            // Scale to fit (max dimension = 2 units)
            const maxDim = Math.max(size.x, size.y, size.z);
            const scale = 2 / maxDim;
            avatar.scale.setScalar(scale);
            
            // Center the model
            avatar.position.sub(center.multiplyScalar(scale));
            avatar.position.y = -1.2; // Lower character even more
            
            // Enable shadows
            avatar.traverse((child) => {
                if (child.isMesh) {
                    child.castShadow = true;
                    child.receiveShadow = true;
                }
            });
            
            // Add glow effect
            addGlowEffect(avatar);
            
            scene.add(avatar);
            modelLoaded = true;
            
            console.log('Character model loaded successfully!');
        },
        function (progress) {
            console.log('Loading progress:', (progress.loaded / progress.total * 100) + '%');
        },
        function (error) {
            console.error('Error loading model:', error);
            // Fallback to cube if model fails to load
            createFallbackCube();
        }
    );
}

// Load Car Model
function loadCarModel() {
    const loader = new THREE.GLTFLoader();
    
    loader.load(
        'toon__bugatti_chiron_pur_sport.glb',
        function (gltf) {
            carModel = gltf.scene;
            
            // Scale and position the car behind the character
            const box = new THREE.Box3().setFromObject(carModel);
            const center = box.getCenter(new THREE.Vector3());
            const size = box.getSize(new THREE.Vector3());
            
            const maxDim = Math.max(size.x, size.y, size.z);
            const scale = 4 / maxDim;
            carModel.scale.setScalar(scale);
            
            carModel.position.set(2, -2.0, -5); // Position car beside character
            carModel.rotation.y = Math.PI; // Face backward
            
            // Enable shadows
            carModel.traverse((child) => {
                if (child.isMesh) {
                    child.castShadow = true;
                    child.receiveShadow = true;
                }
            });
            
            scene.add(carModel);
            console.log('Car model loaded successfully!');
        },
        function (progress) {
            console.log('Car loading progress:', (progress.loaded / progress.total * 100) + '%');
        },
        function (error) {
            console.error('Error loading car model:', error);
        }
    );
}

// Add glow effect around character
function addGlowEffect(object) {
    // Create a larger, transparent version of the model for glow
    const glowGeometry = new THREE.SphereGeometry(1.5, 32, 32);
    const glowMaterial = new THREE.MeshBasicMaterial({
        color: 0x9333ea,
        transparent: true,
        opacity: 0.3,
        side: THREE.BackSide
    });
    
    glowEffect = new THREE.Mesh(glowGeometry, glowMaterial);
    glowEffect.scale.copy(object.scale).multiplyScalar(1.2);
    
    // Add pulsing animation to glow
    let glowTime = 0;
    function animateGlow() {
        if (glowEffect) {
            glowTime += 0.02;
            const pulse = Math.sin(glowTime) * 0.1 + 0.9;
            glowEffect.scale.copy(object.scale).multiplyScalar(1.2 * pulse);
            glowEffect.material.opacity = 0.3 * pulse;
        }
    }
    
    // Store glow animation function
    glowEffect.userData.animate = animateGlow;
    
    scene.add(glowEffect);
}

// Fallback cube if model fails to load
function createFallbackCube() {
    const geometry = new THREE.BoxGeometry(1.5, 1.5, 1.5);
    const material = new THREE.MeshPhongMaterial({ 
        color: 0x9333ea,
        emissive: 0x9333ea,
        emissiveIntensity: 0.2,
        shininess: 100
    });
    avatar = new THREE.Mesh(geometry, material);
    avatar.castShadow = true;
    avatar.receiveShadow = true;
    scene.add(avatar);
    
    addGlowEffect(avatar);
    modelLoaded = true;
    
    console.log('Using fallback cube model');
}
function onAvatarClick() {
    if (isJumping) return;
    
    isJumping = true;
    clickCount++;
    maduroBalance += 10;
    
    // Update UI
    document.getElementById('balance').textContent = maduroBalance;
    document.getElementById('clickCount').textContent = clickCount;
    
    // Play sound
    playJumpSound();
    
    // Jump animation
    const jumpHeight = 2;
    const jumpDuration = 500;
    const startY = avatar.position.y;
    const startTime = Date.now();
    
    function animateJump() {
        const elapsed = Date.now() - startTime;
        const progress = elapsed / jumpDuration;
        
        if (progress < 1) {
            // Easing function for smooth jump
            const easeProgress = 1 - Math.abs(2 * progress - 1);
            avatar.position.y = startY + (jumpHeight * easeProgress);
            // Remove rotation during jump - completely steady
            requestAnimationFrame(animateJump);
        } else {
            avatar.position.y = startY;
            isJumping = false;
        }
    }
    
    animateJump();
    
    // Visual feedback - flash effect
    const originalColor = avatar.material.color.getHex();
    avatar.material.color.setHex(0xffffff);
    setTimeout(() => {
        avatar.material.color.setHex(originalColor);
    }, 100);
}

// Wallet connection simulation
function connectWallet() {
    const walletBtn = document.getElementById('walletBtn');
    const walletText = document.getElementById('walletText');
    
    if (!walletConnected) {
        // Simulate wallet connection
        walletText.textContent = 'Connecting...';
        walletBtn.disabled = true;
        
        setTimeout(() => {
            walletConnected = true;
            walletText.textContent = '0x1234...5678';
            walletBtn.disabled = false;
            walletBtn.classList.remove('bg-purple-600', 'hover:bg-purple-700');
            walletBtn.classList.add('bg-green-600', 'hover:bg-green-700');
            
            // Add some starting balance for demo
            maduroBalance = 100;
            document.getElementById('balance').textContent = maduroBalance;
        }, 1500);
    } else {
        // Disconnect wallet
        walletConnected = false;
        walletText.textContent = 'Connect Wallet';
        walletBtn.classList.remove('bg-green-600', 'hover:bg-green-700');
        walletBtn.classList.add('bg-purple-600', 'hover:bg-purple-700');
        
        // Reset balance
        maduroBalance = 0;
        clickCount = 0;
        document.getElementById('balance').textContent = maduroBalance;
        document.getElementById('clickCount').textContent = clickCount;
    }
}

// Shop Functions
function initShop() {
    renderShopItems();
    renderShopItemsDisplay();
    updateShopBalance();
}

function renderShopItemsDisplay() {
    const shopItemsDisplay = document.getElementById('shopItemsDisplay');
    shopItemsDisplay.innerHTML = '';
    
    shopItems.forEach(item => {
        const itemElement = document.createElement('div');
        itemElement.className = 'bg-gray-800/50 rounded-lg p-2 border border-gray-700 hover:border-purple-500/50 transition-all cursor-pointer text-center';
        
        const statusIcon = item.owned ? (item.equipped ? '✅' : item.icon) : '🔒';
        const opacity = item.owned ? 'opacity-100' : 'opacity-50';
        
        itemElement.innerHTML = `
            <div class="text-2xl ${opacity}">${statusIcon}</div>
            <div class="text-xs text-gray-400 mt-1">${item.price}</div>
        `;
        
        itemElement.addEventListener('click', () => handleItemAction(item.id));
        shopItemsDisplay.appendChild(itemElement);
    });
}

function renderShopItems() {
    const shopItemsContainer = document.getElementById('shopItems');
    shopItemsContainer.innerHTML = '';
    
    shopItems.forEach(item => {
        const itemElement = document.createElement('div');
        itemElement.className = 'bg-gray-800/50 rounded-lg p-4 border border-gray-700 hover:border-purple-500/50 transition-all';
        
        const statusIcon = item.owned ? (item.equipped ? '✅' : item.icon) : '🔒';
        const buttonText = item.owned ? (item.equipped ? 'Equipped' : 'Equip') : 'Buy';
        const buttonClass = item.owned ? 
            (item.equipped ? 'bg-green-600' : 'bg-blue-600 hover:bg-blue-700') : 
            'bg-purple-600 hover:bg-purple-700';
        const buttonDisabled = item.owned ? false : (maduroBalance < item.price);
        
        itemElement.innerHTML = `
            <div class="flex items-center justify-between">
                <div class="flex items-center space-x-3">
                    <div class="text-2xl">${item.icon}</div>
                    <div>
                        <div class="font-semibold text-white">${statusIcon} ${item.name}</div>
                        <div class="text-sm text-gray-400">${item.price} $MADURO</div>
                    </div>
                </div>
                <button 
                    onclick="handleItemAction('${item.id}')" 
                    class="${buttonClass} px-3 py-1 rounded text-sm font-semibold transition-all ${buttonDisabled ? 'opacity-50 cursor-not-allowed' : ''}"
                    ${buttonDisabled ? 'disabled' : ''}>
                    ${buttonText}
                </button>
            </div>
        `;
        
        shopItemsContainer.appendChild(itemElement);
    });
}

function handleItemAction(itemId) {
    const item = shopItems.find(i => i.id === itemId);
    if (!item) return;
    
    if (item.owned) {
        if (item.equipped) {
            // Unequip item
            unequipItem(item);
        } else {
            // Equip item
            equipItem(item);
        }
    } else {
        // Buy item
        if (maduroBalance >= item.price) {
            buyItem(item);
        }
    }
}

function buyItem(item) {
    maduroBalance -= item.price;
    item.owned = true;
    
    // Update UI
    document.getElementById('balance').textContent = maduroBalance;
    updateShopBalance();
    renderShopItems();
    renderShopItemsDisplay();
    
    console.log(`Purchased ${item.name}!`);
}

function equipItem(item) {
    // Unequip current item of same type
    if (equippedItems[item.type]) {
        equippedItems[item.type].equipped = false;
    }
    
    // Equip new item
    item.equipped = true;
    equippedItems[item.type] = item;
    
    renderShopItems();
    renderShopItemsDisplay();
    console.log(`Equipped ${item.name}!`);
}

function unequipItem(item) {
    item.equipped = false;
    equippedItems[item.type] = null;
    
    renderShopItems();
    renderShopItemsDisplay();
    console.log(`Unequipped ${item.name}!`);
}

function openShop() {
    const sidebar = document.getElementById('shopSidebar');
    sidebar.classList.remove('translate-x-full');
    updateShopBalance();
}

function closeShop() {
    const sidebar = document.getElementById('shopSidebar');
    sidebar.classList.add('translate-x-full');
}

function updateShopBalance() {
    document.getElementById('shopBalance').textContent = maduroBalance;
}

// Animation loop
function animate() {
    requestAnimationFrame(animate);
    
    // Rotate avatar continuously - DISABLED
    // if (avatar && !isJumping) {
    //     avatar.rotation.y += 0.01;
    //     avatar.rotation.x += 0.005;
    // }
    
    // Animate glow effect
    if (glowEffect && glowEffect.userData.animate) {
        glowEffect.userData.animate();
    }
    
    // Rotate particles
    scene.children.forEach(child => {
        if (child instanceof THREE.Points) {
            child.rotation.y += 0.002;
            child.rotation.x += 0.001;
        }
    });
    
    renderer.render(scene, camera);
}

// Handle window resize
function onWindowResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
}

// Initialize game
function init() {
    initScene();
    animate();
    
    // Initialize shop
    initShop();
    
    // Start token utility info toggle
    startTokenUtilityToggle();
    
    // Event listeners
    document.getElementById('walletBtn').addEventListener('click', connectWallet);
    document.getElementById('shopBtn').addEventListener('click', openShop);
    document.getElementById('closeShopBtn').addEventListener('click', closeShop);
    window.addEventListener('resize', onWindowResize);
    
    console.log('$MADURO Web3 Game initialized!');
}

// Token utility info toggle
function startTokenUtilityToggle() {
    setInterval(() => {
        const tokenUtilityInfo = document.getElementById('tokenUtilityInfo');
        tokenUtilityInfo.classList.remove('hidden');
        
        setTimeout(() => {
            tokenUtilityInfo.classList.add('hidden');
        }, 10000); // Show for 10 seconds
    }, 20000); // Every 20 seconds
}

// Start the game when page loads
window.addEventListener('load', init);
