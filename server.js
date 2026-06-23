const http = require("http");
const {WebSocketServer} = require("ws");

const server = http.createServer((req, res) => {
  res.writeHead(200, {"Content-Type":"text/plain","Access-Control-Allow-Origin":"*"});
  res.end("DRIFT.io server running");
});

const wss = new WebSocketServer({server});
const rooms = {};

wss.on("connection", (ws) => {
  let playerId = Math.random().toString(36).substr(2,8);
  let currentRoom = null;

  ws.on("message", (raw) => {
    try {
      const msg = JSON.parse(raw);
      if(msg.type === "join") {
        const room = msg.room.toUpperCase();
        if(!rooms[room]) rooms[room] = {players: {}};
        if(Object.keys(rooms[room].players).length >= 8) {
          ws.send(JSON.stringify({type:"error",msg:"Room full"}));
          return;
        }
        rooms[room].players[playerId] = ws;
        currentRoom = room;
        const count = Object.keys(rooms[room].players).length;
        broadcast(room, {type:"joined", count, id: playerId});
      }
      if(msg.type === "state" && currentRoom) {
        const room = rooms[currentRoom];
        if(!room) return;
        const data = JSON.stringify({type:"state",id:playerId,x:msg.x,y:msg.y,a:msg.a,s:msg.s,l:msg.l,c:msg.c,f:msg.f});
        for(const [id, peer] of Object.entries(room.players)) {
          if(id !== playerId && peer.readyState === 1) peer.send(data);
        }
      }
    } catch(e) {}
  });

  ws.on("close", () => {
    if(currentRoom && rooms[currentRoom]) {
      delete rooms[currentRoom].players[playerId];
      const count = Object.keys(rooms[currentRoom].players).length;
      if(count === 0) delete rooms[currentRoom];
      else broadcast(currentRoom, {type:"left", id: playerId, count});
    }
  });
});

function broadcast(room, data) {
  if(!rooms[room]) return;
  const msg = JSON.stringify(data);
  for(const peer of Object.values(rooms[room].players)) {
    if(peer.readyState === 1) peer.send(msg);
  }
}

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log("Server on port " + PORT));
