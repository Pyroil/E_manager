// Standaard: rechtstreeks naar de Flask-route (werkt direct na download,
// zowel met de kale dev-server als met de meeste Apache/WSGI-opstellingen
// zonder extra alias). Draai je achter een reverse proxy met een /api/-
// prefix, pas dit dan aan naar  '/api/E_manager/'.
const API_URL = "/E_manager/";

const nodes = [
  { id: 'lp',    label: 'Laadpaal',          x:  50, y: 250},
  { id: 'wp',    label: 'Warmtepomp',        x:  50, y: 450},
  { id: 'pv',    label: 'Zonnepanelen',      x: 400, y:  50},
  { id: 'overig',label: 'Overig',            x: 400, y: 450},
  { id: 'huis',  label: 'ENERGIE MANAGER',   x: 400, y: 250},
  { id: 'net',   label: 'Net',               x: 750, y: 250},
  { id: 'sum',   label: 'Summary',           x:  50, y:  50},
];

let lineLayer;
let nodeLayer;
let refreshTimer;
const nodeLines = {};
const nodeArrows = {};

const El = [];
const nodeEls = {};

const cent = [];
const Point = [];
const huisPoint = [];
const p1 = [];
const p2 = [];

// ---- Tekenen van de nodes met de attributes ----
document.addEventListener("DOMContentLoaded", () => {
   nodeLayer = document.getElementById('nodes');
   lineLayer = document.getElementById('lines');
   nodes.forEach(node => {
      const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      g.classList.add('node');
      g.setAttribute('data-id', node.id);
      const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      const t1 = document.createElementNS('http://www.w3.org/2000/svg', 'tspan');
      const t2 = document.createElementNS('http://www.w3.org/2000/svg', 'tspan');
      const t3 = document.createElementNS('http://www.w3.org/2000/svg', 'tspan');
      const t4 = document.createElementNS('http://www.w3.org/2000/svg', 'tspan');

      rect.setAttribute('x', node.x);
      rect.setAttribute('y', node.y);
      rect.setAttribute('width', 200);
      rect.setAttribute('height',100);
      rect.setAttribute('rx', 20);
      rect.setAttribute('ry', 80);
      rect.setAttribute('fill', 'orange');
      rect.setAttribute('stroke', 'orange');
      rect.setAttribute('stroke-width', '10');

      text.setAttribute('x', node.x + 10);
      text.setAttribute('y', node.y + 20);
      text.setAttribute('font-size', '14');
      text.setAttribute('font-family', 'sans-serif');
      if (node.id == "huis") {
         rect.setAttribute('fill', 'lightblue');
         rect.setAttribute('stroke', 'steelblue');
         text.setAttribute('y', node.y + 46);
      }
      if (node.id == "pv") {
         rect.setAttribute('fill', 'lightgreen');
         rect.setAttribute('stroke', 'lightgreen');
      }
      if (node.id == "net") {
         rect.setAttribute('fill', 'steelblue');
         rect.setAttribute('stroke', 'steelblue');
      }
      if (node.id == "sum") {
         rect.setAttribute('rx', 0);
         rect.setAttribute('ry', 0);
         rect.setAttribute('fill', '#000');
         rect.setAttribute('stroke', '#fff');
         rect.setAttribute('stroke-width', '3');
      }


  // hoofdlabel
      t1.textContent = node.label;
      const w = parseFloat(rect.getAttribute('width'));
      t1.setAttribute('x', node.x + w / 2);   // midden van de node
      t1.setAttribute('dy', '10');
      t1.setAttribute('text-anchor', 'middle');
      t1.setAttribute('font-size', '18');
      t1.setAttribute('font-weight', 'bold');

  // extra data
      t2.textContent = '';
      t2.setAttribute('x', node.x + 10);
      t2.setAttribute('dy', '45');
      t2.setAttribute('fill', '#000');

      t3.textContent = '';
      t3.setAttribute('x', node.x + 70);
      t3.setAttribute('dy', '0');
      t3.setAttribute('fill', '#000');

      t4.textContent = '';
      t4.setAttribute('x', node.x + 150);
      t4.setAttribute('dy', '0');
      t4.setAttribute('fill', 'white');

      if (node.id == "sum") {
         t1.setAttribute('fill', 'steelblue');
         t2.setAttribute('dy', 15);
         t2.setAttribute('fill', '#fff');
         t3.setAttribute('x', node.x + 10);
         t3.setAttribute('dy', 20);
         t3.setAttribute('fill', '#fff');
         t4.setAttribute('x', node.x + 10);
         t4.setAttribute('dy', 20);
         t4.setAttribute('fill', '#fff');
      }
      text.appendChild(t1);
      text.appendChild(t2);
      text.appendChild(t3);
      text.appendChild(t4);

      g.appendChild(rect);
      g.appendChild(text);
      nodeLayer.appendChild(g);
      nodeEls[node.id] = { g, text, t1, t2, t3, t4 };
   });

   El["huis"] = document.querySelector(`[data-id="${"huis"}"]`);
   cent["huis"] = center(El["huis"]);

   setTimeout(EnergyData, 50);
   refreshTimer = setInterval(EnergyData, 5000);
});

const wrapper = document.getElementById('wrapper');

// ---- Posities van wrapper (belangrijk!) ----
function center(el) {
  const r = el.getBBox();
  return {
    x: r.x + r.width / 2,
    y: r.y + r.height / 2
  };
}

// ---- Bepalen van waar de lijn moet starten en eindigen ----
function edgePoint(fromEl, toEl) {
  const r1 = fromEl.getBBox();
  const r2 = toEl.getBBox();
  const center1 = { x: r1.x + r1.width/2, y: r1.y + r1.height/2 };
  const center2 = { x: r2.x + r2.width/2, y: r2.y + r2.height/2 };
  const candidates = [
    { x: r1.x,               y: center1.y }, // links
    { x: r1.x + r1.width,    y: center1.y }, // rechts
    { x: center1.x,          y: r1.y },      // boven
    { x: center1.x,          y: r1.y + r1.height } // onder
  ];

  let best = candidates[0];
  let bestDist = Infinity;

  for (const c of candidates) {
    const dx = c.x - center2.x;
    const dy = c.y - center2.y;
    const dist = Math.sqrt(dx*dx + dy*dy);

    if (dist < bestDist) {
      bestDist = dist;
      best = c;
    }
  }
  return best;
}

// ---- Lijn tekenen ----
function renderNode(id, kW) {
  if (id !== "huis") {
     El[id] = document.querySelector(`[data-id="${id}"]`);
     cent[id] = center(El[id]);

     p1[id] = edgePoint(El[id], El["huis"]);
     p2[id] = edgePoint(El["huis"], El[id]);

     const size = Math.abs(kW) * 3;
     let col;
     if (kW > 0 && id != "pv") { col = "red"; } else { col = "green"; }

     if (!nodeLines[id]) {
        nodeLines[id] = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        lineLayer.appendChild(nodeLines[id]);
     }

     const l = nodeLines[id];
     l.setAttribute('d', `M ${p1[id].x} ${p1[id].y} L ${p2[id].x} ${p2[id].y}`);
     l.setAttribute('stroke', col);
     l.setAttribute('stroke-width', size);
     l.setAttribute('fill', 'none');
     l.setAttribute('stroke-linecap', 'square');
     let reverse = true;
     if ((kW > 0 && id === "net") || id === "pv"){reverse = false;}
     nodeEls[id].t2.textContent = kW + " kW";

     placeMidArrow(id, p1[id], p2[id], size * 2, col, reverse);
   } else {
     nodeEls[id].t1.setAttribute('fill', 'white');
     nodeEls[id].t1.setAttribute('dy', '37');
   }
}

// ---- Plaatsen van een pijl in het midden van de lijn ----
function placeMidArrow(id, p1, p2, size = 12, color = "#0077ff", reverse) {
  // middenpunt van de lijn
  const midX = (p1.x + p2.x) / 2;
  const midY = (p1.y + p2.y) / 2;

  // richting van de lijn
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  if (!nodeArrows[id]) {
     nodeArrows[id] = document.createElementNS('http://www.w3.org/2000/svg', 'path');
     lineLayer.appendChild(nodeArrows[id]);
  }
  const arrow = nodeArrows[id];
  // driehoek maken
  arrow.setAttribute("d", `M0,0 L${size},${size/2} L0,${size} Z`);
  arrow.setAttribute("fill", color);
  // driehoek centreren + roteren + verplaatsen naar midden
  let angle = Math.atan2(dy, dx) * 180 / Math.PI;
  if (reverse){angle += 180;}
  arrow.setAttribute(
    "transform",
    `translate(${midX}, ${midY}) rotate(${angle}) translate(${-size/2}, ${-size/2})`
  );
  return arrow;
}

// ---- Data in de nodes plaatsen ----
function renderData(price, cost, block, block_pv, max_lp, wp_sp, use_hour, sell_hour, cost_hour, cost_day, use_day, sell_day) {
     const line =   "uur(kWh)    " + use_hour + "  -    " + sell_hour + "  v - l";
     nodeEls["sum"].t2.style.whiteSpace = "pre";
     nodeEls["sum"].t2.textContent = line;
     const line3 =  "24u(kWh)   " + use_day + "  -  " + sell_day + "  v - l";
     nodeEls["sum"].t3.style.whiteSpace = "pre";
     nodeEls["sum"].t3.textContent = line3;
     const line2 =   "kosten(€)  " + cost_hour + "/uur   " + cost_day + "/dag";
     nodeEls["sum"].t4.style.whiteSpace = "pre";
     nodeEls["sum"].t4.textContent = line2;

     nodeEls["net"].t3.textContent = price+"€/kWh";
     nodeEls["net"].t4.textContent = cost+" €";
     nodeEls["wp"].t4.textContent = wp_sp+"°C";
     nodeEls["wp"].t4.setAttribute('fill', '#000');
     if (block){
        nodeEls["wp"].t4.textContent = "block";
        nodeEls["wp"].t4.setAttribute('fill', 'red');
        nodeEls["lp"].t4.textContent = "block";
        nodeEls["lp"].t4.setAttribute('fill', 'red');
     }
     if (block_pv){nodeEls["pv"].t4.textContent = "block"; nodeEls["pv"].t4.setAttribute('fill', 'red');}
     if (max_lp){nodeEls["lp"].t4.textContent = "MAX"; nodeEls["lp"].t4.setAttribute('fill', 'lightgreen');}
}

// ---- data ophalen en berekenen ----
async function EnergyData() {
    const energy = await getEnergyData(API_URL);
    if (!energy || energy.error) {
       return;   // fetch mislukt of energy.json niet beschikbaar - volgende cyclus opnieuw proberen
    }

    let price = 0;
    const block = energy["hourData"]["block"];
    const block_pv = energy["hourData"]["block_pv"];
    const max_lp   = energy["hourData"]["max_lp"];

    let kWoverig = 0;
    for (const id of ["net", "pv", "lp", "wp"]){
       let kW = 0;
       if (id == "net"){
          kW = energy[id]["levering"] * (-1);
       }
       if (id == "pv"){
          kW = energy[id]["levering"];
       }
       if (id !== "pv"){
          kW = kW + energy[id]["verbruik"] ;
       }
       if (id == "pv" || id == "net"){
          kWoverig = kWoverig + kW;
       } else {
          kWoverig = kWoverig - kW;
       }
       kW = kW.toFixed(1);
       renderNode(id, kW);
    }
    kWoverig = kWoverig.toFixed(1);
    renderNode("overig", kWoverig);
    if (energy["net"]["levering"] > 0) {
       price = parseFloat(energy["hourData"]["price_sell"] ?? 0).toFixed(2);
    } else {
       price = parseFloat(energy["hourData"]["price"] ?? 0).toFixed(2);
    }
    const cost = parseFloat(price * (energy["net"]["levering"]*(-1) + energy["net"]["verbruik"])).toFixed(2);

    const wp_sp = parseFloat(energy["hourData"]["wp_sp"] ?? 0).toFixed(1);

    const cost1 = (energy["cost"] && energy["cost"]["1"]) || {};
    const cost24 = (energy["cost"] && energy["cost"]["24"]) || {};
    const use_hour  = parseFloat(cost1["use"] ?? 0).toFixed(2);
    const sell_hour = parseFloat(cost1["sell"] ?? 0).toFixed(2);
    const cost_hour = parseFloat(cost1["cost"] ?? 0).toFixed(2);
    const cost_day  = parseFloat(cost24["cost"] ?? 0).toFixed(2);
    const use_day   = parseFloat(cost24["use"] ?? 0).toFixed(2);
    const sell_day  = parseFloat(cost24["sell"] ?? 0).toFixed(2);

    renderData(price, cost, block, block_pv, max_lp, wp_sp, use_hour, sell_hour, cost_hour, cost_day, use_day, sell_day);
}

// ---- Energiedata ophalen uit energy.json (via Flask) ----
async function getEnergyData(url) {
   try {
        const response = await fetch(url, {
            method:  "GET",
            headers: {"Content-Type": "application/json",},
        });
        if (!response.ok) {
            const errorData = await response.json();
            console.error("Error:", errorData.error);
            return null;
        } else {
            return await response.json();
        }
    } catch (error) {
        console.error("Fetch error:", error);
        return null;
    }
}
