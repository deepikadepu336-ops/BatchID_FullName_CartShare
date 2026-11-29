const THRESHOLD = 75;
const SHIPPING = 4.99;
let currentRoom = "";
let userName = "";
let roomChannel = null;

const $ = (id) => document.getElementById(id);

function escapeHtml(value) {
  const div = document.createElement("div");
  div.textContent = value;
  return div.innerHTML;
}

function makeCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return Array.from({ length: 6 }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
}

function roomKey(code) {
  return `cartshare-room-${code}`;
}

function newRoom(code) {
  return { code, threshold: THRESHOLD, items: [], activities: [], members: [] };
}

function getRoom(code = currentRoom) {
  return JSON.parse(localStorage.getItem(roomKey(code)) || "null");
}

function saveRoom(room, broadcast = true) {
  localStorage.setItem(roomKey(currentRoom), JSON.stringify(room));
  if (broadcast && roomChannel) roomChannel.postMessage({ type: "room-updated", room });
  render(room);
}

function logActivity(room, text) {
  room.activities.unshift({ text, time: Date.now() });
  room.activities = room.activities.slice(0, 30);
  if (!room.members.includes(userName)) room.members.push(userName);
}

function enterRoom(code) {
  currentRoom = code.toUpperCase();
  userName = $("userName").value.trim();
  sessionStorage.setItem("cartshare-user", userName);
  sessionStorage.setItem("cartshare-room", currentRoom);
  $("entryScreen").classList.add("hidden");
  $("appScreen").classList.remove("hidden");
  $("roomLabel").textContent = currentRoom;

  if (typeof BroadcastChannel !== "undefined") {
    roomChannel = new BroadcastChannel(`cartshare-${currentRoom}`);
    roomChannel.onmessage = (event) => {
      if (event.data?.type === "room-updated") render(event.data.room);
    };
  }

  const room = getRoom();
  if (room) {
    if (!room.members.includes(userName)) room.members.push(userName);
    logActivity(room, `${userName} joined the room`);
    saveRoom(room, false);
  }
  render(room || newRoom(currentRoom));
}

$("joinForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const code = $("roomCode").value.trim().toUpperCase();
  if (!getRoom(code)) {
    alert("Room not found. Create a new room or check the code.");
    return;
  }
  enterRoom(code);
});

$("createRoom").addEventListener("click", () => {
  userName = $("userName").value.trim();
  if (!userName) {
    alert("Enter your name first.");
    $("userName").focus();
    return;
  }
  let code;
  do { code = makeCode(); } while (getRoom(code));
  saveRoomToCreate(code);
});

function saveRoomToCreate(code) {
  const room = newRoom(code);
  localStorage.setItem(roomKey(code), JSON.stringify(room));
  $("roomCode").value = code;
  enterRoom(code);
}

$("itemForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const name = $("itemName").value.trim();
  const price = Number($("itemPrice").value);
  const quantity = Number($("itemQty").value);
  if (!name || price <= 0 || quantity < 1) return;

  const room = getRoom();
  const id = globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;
  room.items.push({ id, name, price, quantity, addedBy: userName });
  logActivity(room, `${userName} added ${quantity} × ${name}`);
  saveRoom(room);
  event.target.reset();
  $("itemQty").value = 1;
  $("itemName").focus();
});

$("cartList").addEventListener("click", (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;
  const room = getRoom();
  const item = room.items.find((entry) => entry.id === button.dataset.id);
  if (!item) return;

  if (button.dataset.action === "remove") {
    room.items = room.items.filter((entry) => entry.id !== item.id);
    logActivity(room, `${userName} removed ${item.name}`);
  } else if (button.dataset.action === "minus") {
    item.quantity -= 1;
    if (item.quantity <= 0) room.items = room.items.filter((entry) => entry.id !== item.id);
    logActivity(room, `${userName} updated ${item.name} quantity`);
  } else {
    item.quantity += 1;
    logActivity(room, `${userName} updated ${item.name} quantity`);
  }
  saveRoom(room);
});

$("leaveRoom").addEventListener("click", () => {
  if (roomChannel) roomChannel.close();
  sessionStorage.removeItem("cartshare-room");
  $("appScreen").classList.add("hidden");
  $("entryScreen").classList.remove("hidden");
  $("roomCode").value = "";
  currentRoom = "";
});

$("copyRoom").addEventListener("click", async () => {
  await navigator.clipboard?.writeText(currentRoom);
  $("copyRoom").textContent = "Copied";
  setTimeout(() => $("copyRoom").textContent = "Copy", 1200);
});

$("printReceipt").addEventListener("click", () => window.print());

window.addEventListener("storage", (event) => {
  if (currentRoom && event.key === roomKey(currentRoom)) render(getRoom());
});

function render(room) {
  if (!room) return;
  const subtotal = room.items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const shipping = subtotal >= THRESHOLD || subtotal === 0 ? 0 : SHIPPING;
  const total = subtotal + shipping;
  $("itemCount").textContent = room.items.reduce((sum, item) => sum + item.quantity, 0);
  $("totalTop").textContent = money(subtotal);
  $("subtotal").textContent = money(subtotal);
  $("shipping").textContent = shipping ? money(shipping) : "Free";
  $("grandTotal").textContent = money(total);
  $("progressText").textContent = `${money(subtotal)} / ${money(THRESHOLD)}`;
  $("progressBar").style.width = `${Math.min((subtotal / THRESHOLD) * 100, 100)}%`;

  $("cartList").innerHTML = room.items.length ? room.items.map((item) => `
    <article class="cart-item">
      <div class="item-avatar">${escapeHtml(item.name.charAt(0).toUpperCase())}</div>
      <div class="item-info"><strong>${escapeHtml(item.name)}</strong><small>${escapeHtml(item.addedBy)} · ${money(item.price)}</small></div>
      <div class="qty-controls">
        <button type="button" data-action="minus" data-id="${item.id}" aria-label="Decrease quantity">−</button>
        <span>${item.quantity}</span>
        <button type="button" data-action="plus" data-id="${item.id}" aria-label="Increase quantity">+</button>
      </div>
      <button class="remove" type="button" data-action="remove" data-id="${item.id}" aria-label="Remove item">×</button>
    </article>`).join("") : '<div class="empty">Your shared cart is empty</div>';

  $("activityList").innerHTML = room.activities.length ? room.activities.map((entry) => `
    <div class="activity-item"><span class="activity-dot"></span><div>${escapeHtml(entry.text)}<time>${new Date(entry.time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</time></div></div>`
  ).join("") : '<div class="empty">No activity yet</div>';
}

function money(value) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(value);
}

function restoreSession() {
  const savedUser = sessionStorage.getItem("cartshare-user");
  const savedRoom = sessionStorage.getItem("cartshare-room");
  if (savedUser) $("userName").value = savedUser;
  if (savedUser && savedRoom && getRoom(savedRoom)) enterRoom(savedRoom);
}

restoreSession();