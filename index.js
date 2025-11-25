const { default: makeWASocket, useMultiFileAuthState } = require("@whiskeysockets/baileys");
const qrcode = require("qrcode-terminal");
const fs = require("fs");
const path = require("path");

// File to store the admin LID persistently
const ADMIN_FILE = path.join(__dirname, "admin_lid.json");

// Load admin LID if exists
let ADMIN_LID = null;
if (fs.existsSync(ADMIN_FILE)) {
    try {
        const data = fs.readFileSync(ADMIN_FILE, "utf-8");
        const json = JSON.parse(data);
        if (json.ADMIN_LID) {
            ADMIN_LID = json.ADMIN_LID;
            console.log(`Loaded saved ADMIN LID: ${ADMIN_LID}`);
        }
    } catch (err) {
        console.error("Failed to read admin LID file:", err);
    }
}

async function startBot() {
    const { state, saveCreds } = await useMultiFileAuthState("auth_info");
    const sock = makeWASocket({
        printQRInTerminal: false, // Set true if you need to scan QR
        auth: state
    });

    sock.ev.on("creds.update", saveCreds);

    // Connection handler
    sock.ev.on("connection.update", (update) => {
        const { connection, qr } = update;

        if (qr) {
            qrcode.generate(qr, { small: true });
            console.log("Scan this QR with your WhatsApp.");
        }

        if (connection === "open") {
            console.log("Bot connected successfully! ✅");
        }

        if (connection === "close") {
            console.log("Disconnected. Reconnecting in 2s...");
            setTimeout(startBot, 2000);
        }
    });

    // Listen to all group messages
    sock.ev.on("messages.upsert", async ({ messages }) => {
        const msg = messages[0];
        if (!msg.message) return;

        const chat = msg.key.remoteJid;
        const sender = msg.key.participant;

        // Only process group messages
        if (!chat.endsWith("@g.us")) return;

        // Auto-detect admin LID if not yet saved
        if (!ADMIN_LID) {
            ADMIN_LID = sender;
            console.log(`Detected ADMIN LID automatically: ${ADMIN_LID}`);

            // Save to file
            try {
                fs.writeFileSync(ADMIN_FILE, JSON.stringify({ ADMIN_LID }, null, 2));
                console.log("ADMIN LID saved persistently ✅");
            } catch (err) {
                console.error("Failed to save ADMIN LID:", err);
            }
        }

        // If sender is admin → send D privately
        if (sender === ADMIN_LID) {
            console.log("ADMIN detected! Sending D now...");

            await sock.sendMessage(ADMIN_LID, {
                text: "D"
            });

            console.log("D sent instantly! ⚡");
        }
    });
}

startBot();
