const euro = new Intl.NumberFormat('en-IE', { style: 'currency', currency: 'EUR' });
const number = new Intl.NumberFormat('en-IE', { maximumFractionDigits: 2 });
const field = (label, value, min = 0, max = null, step = 'any') => ({ label, value, min, max, step });
const choice = (label, ...options) => ({ label, options });
const text = (label, value) => ({ label, value });
const route = ['Lyon → Milan', 'Milan → Lyon', 'Lyon → Turin'];
const cargo = ['Standard', 'Refrigerated'];
const passportFields = [
  choice('Shipment lane', ...route), field('Weight (kg)', 1800, 0.01),
  field('Volume (m³)', 12, 0.01), choice('Cargo type', ...cargo),
  field('Pickup window opens (hour)', 14, 0, 23), field('Pickup window closes (hour)', 17, 0, 23),
  text('Document reference', 'DDT-1042'), choice('Document status', 'Verified', 'Pending review', 'Missing')
];
const sampleShipments = [
  [0, 1800, 12, 0, 14, 17, 'DDT-1042', 0],
  [0, 950, 6, 0, 15, 16, 'DDT-1043', 0],
  [1, 1200, 9, 1, 13, 18, 'DDT-1044', 0]
];
const sampleTrips = [
  [0, 2500, 18, 0, 15, 340, 105, 35, 250],
  [0, 1600, 10, 0, 15.75, 390, 105, 35, 350],
  [1, 2100, 15, 1, 14, 310, 120, 30, 250]
];
const shipments = sampleShipments.map(values => [...values]);
const trips = sampleTrips.map(values => [...values]);
let shipmentIndex = 0;
let tripIndex = 0;

function passportIssues(values) {
  const [, weight, volume, , start, end, document, status] = values;
  const issues = [];
  if (weight <= 0 || volume <= 0) issues.push('Enter a positive weight and volume.');
  if (start >= end) issues.push('The pickup window must end after it starts on the same day.');
  if (!document || status !== 0) issues.push('Enter a document reference and mark it verified after review.');
  return issues;
}

const modules = [
  {
    name: 'Empty Space Marketplace',
    description: 'Compare shipments and return trips. Edit any candidate to see the ranking update.',
    fields: [choice('Truck lane', ...route), field('Spare payload (kg)', 2500), field('Spare volume (m³)', 18),
      choice('Truck type', ...cargo), field('Planned pickup (hour)', 15, 0, 23),
      field('Revenue (€)', 340), field('Added cost (€)', 105), field('Platform fee (€)', 35), field('Cost if pickup is late (€)', 250)],
    run(trip) {
      const shipment = shipments[shipmentIndex];
      const { issues, margin } = evaluateMatch(trip, shipment);
      return [issues.length ? 'Pair needs review' : 'Pair meets constraints',
        [`Margin before delay cost: ${euro.format(margin)}`,
          `Shipment: ${route[shipment[0]]} · ${number.format(shipment[1])} kg · ${number.format(shipment[2])} m³`, ...issues]];
    }
  },
  {
    name: 'Warehouse Airbnb',
    description: 'Check whether a pallet request fits the warehouse and calculate its contribution.',
    fields: [field('Available pallet slots', 48, 0, null, 1), field('Requested pallet slots', 30, 1, null, 1),
      field('Availability from day 1 (days)', 18, 1, null, 1), field('Requested start day', 3, 1, null, 1),
      field('Booking length (days)', 14, 1, null, 1), choice('Storage type', ...cargo),
      choice('Cargo requirement', ...cargo), field('Daily revenue per slot (€)', 1.2),
      field('Daily cost per slot (€)', .45), field('Daily fee per slot (€)', .15)],
    run([available, requested, days, start, duration, storage, cargoType, price, cost, fee]) {
      const issues = [];
      if (requested > available) issues.push('Reduce the pallet count or find more space.');
      if (start + duration - 1 > days) issues.push('Shorten or move the booking into the available window.');
      if (storage !== cargoType) issues.push('Choose storage suited to the cargo.');
      const margin = requested * duration * (price - cost - fee);
      if (margin <= 0) issues.push('Daily revenue must exceed costs and fees.');
      return [issues.length ? 'Booking needs review' : 'Space available',
        [`${requested * duration} pallet-days · Estimated contribution ${euro.format(margin)}`, ...issues]];
    }
  },
  {
    name: 'Supply Chain Time Machine',
    description: 'See how a demand spike, outage or congestion would affect a day’s backlog.',
    fields: [field('Expected orders', 480, 0, null, 1), field('Daily capacity (orders)', 520, 1),
      field('Demand increase (%)', 20), field('Capacity lost to outage (%)', 10, 0, 100),
      field('Capacity lost to congestion (%)', 5, 0, 100), field('Cost per backlogged order (€)', 6)],
    run([orders, capacity, demand, failure, traffic, cost]) {
      const base = Math.max(0, orders - Math.floor(capacity));
      const scenarioOrders = Math.ceil(orders * (1 + demand / 100));
      const scenarioCapacity = Math.floor(capacity * (1 - failure / 100) * (1 - traffic / 100));
      const backlog = Math.max(0, scenarioOrders - scenarioCapacity);
      return [`${number.format(backlog)} orders in backlog`,
        [`Baseline: ${base} backlogged orders`, `Scenario: ${scenarioOrders} orders and ${scenarioCapacity} order slots`,
          `Estimated extra cost ${euro.format((backlog - base) * cost)}`],
        backlog > 0, [['Baseline backlog', base], ['Scenario backlog', backlog]]];
    }
  },
  {
    name: 'Smart Workforce Network',
    description: 'Estimate shift staffing and fill the gap with available internal staff and approved agencies.',
    fields: [field('Expected orders per shift', 610, 0, null, 1), field('Orders per person per shift', 75, 1),
      field('Staff already assigned', 6, 0, null, 1), field('Available qualified internal staff', 2, 0, null, 1),
      field('Available approved agency staff', 1, 0, null, 1)],
    run([orders, productivity, assigned, internal, agency]) {
      const required = Math.ceil(orders / productivity);
      const shortfall = Math.max(0, required - assigned);
      const transfers = Math.min(shortfall, internal);
      const temp = Math.min(shortfall - transfers, agency);
      return [`${required} people needed for the shift`, [
        `Suggested internal transfers: ${transfers}`, `Agency staff needed: ${temp}`,
        `Unfilled roles: ${shortfall - transfers - temp} · Staff above requirement: ${Math.max(0, assigned - required)}`],
        shortfall > transfers + temp];
    }
  },
  {
    name: 'Flexible Delivery Rewards',
    description: 'Compare a fixed delivery window with a discounted flexible window and estimate uptake and contribution.',
    fields: [field('Eligible orders', 20000, 0, null, 1), field('Estimated uptake (%)', 25, 0, 100),
      field('Savings per flexible order (€)', 4), field('Customer discount (€)', 1),
      field('Fee per order (€)', .5), field('Fixed window (hours)', 1, 1, 24),
      field('Flexible window (hours)', 4, 1, 24)],
    run([eligible, adoption, saving, discount, fee, exact, flexible]) {
      const orders = Math.round(eligible * adoption / 100);
      const unit = saving - discount - fee;
      const valid = flexible > exact && unit > 0 && orders > 0;
      const issues = [];
      if (flexible <= exact) issues.push('Choose a flexible window longer than the fixed window.');
      if (unit <= 0) issues.push('Savings must exceed the discount and fee.');
      if (orders === 0) issues.push('Increase eligible volume or estimated uptake.');
      return [valid ? 'Flexible offer is viable' : 'Offer needs review', [
        `Fixed delivery: ${exact} h · Flexible: ${flexible} h with ${euro.format(discount)} discount`,
        `${number.format(orders)} estimated opt-ins · ${euro.format(unit)} per order`,
        `Estimated contribution ${euro.format(orders * unit)}`, ...issues]];
    }
  },
  {
    name: 'Shipment Passport',
    description: 'Review shipment details and send them to the marketplace. Set the document status based on your review.',
    fields: passportFields,
    run(values) {
      const issues = passportIssues(values);
      return [issues.length ? 'Shipment needs review' : 'Shipment ready to match',
        [`${route[values[0]]} · ${number.format(values[1])} kg · ${number.format(values[2])} m³`, ...issues]];
    }
  }
];

const scenarios = [
  { label: 'Try a capacity shortfall', overrides: { 1: 1400, 2: 10 } },
  { label: 'Try a peak booking', overrides: { 1: 55, 4: 20 } },
  { label: 'Try an outage', overrides: { 2: 35, 3: 30, 4: 15 } },
  { label: 'Try an understaffed shift', overrides: { 0: 850, 4: 0 } },
  { label: 'Try a higher discount', overrides: { 1: 40, 3: 4 } },
  { label: 'Try a missing document', overrides: { 6: '', 7: 2 } }
];
function evaluateMatch(trip, shipment) {
  const [corridor, weight, volume, vehicle, hour, revenue, cost, fee, lateCost] = trip;
  const [lane, load, size, type, start, end] = shipment;
  const issues = passportIssues(shipment);
  if (corridor !== lane) issues.push('Choose a truck lane that matches the shipment direction.');
  if (load > weight || size > volume) issues.push('Choose a truck with enough spare weight and volume capacity.');
  if (type !== vehicle) issues.push('Choose a truck suited to the cargo type.');
  if (hour < start || hour > end) issues.push('Move pickup into the shipment window.');
  const margin = revenue - cost - fee;
  if (margin <= 0) issues.push('Revenue must exceed added costs and fees.');
  const buffer = Math.round((end - hour) * 60);
  // Synthetic pickup history grouped by the time left in the pickup window.
  const [late, total] = buffer < 30 ? [31, 100] : buffer < 90 ? [14, 100] : [5, 100];
  const risk = late / total;
  const expected = margin - risk * lateCost;
  if (expected <= 0) issues.push('Expected margin after delay cost must be positive.');
  return { issues, margin, buffer, late, total, risk, expected };
}

const candidateControls = document.querySelector('#candidate-controls');
const recommendations = document.querySelector('#recommendations');
const matchList = document.querySelector('#match-list');
const approval = document.querySelector('#approval');
let approvedPair;

function renderCandidates() {
  candidateControls.replaceChildren();
  if (active !== 0 && active !== 5) return;
  const isTrip = active === 0;
  const candidates = isTrip ? trips : shipments;
  const kind = isTrip ? 'Trip' : 'Shipment';
  const label = document.createElement('label');
  label.textContent = `Edit ${kind.toLowerCase()}`;
  const select = document.createElement('select');
  candidates.forEach((values, i) => select.add(new Option(`${kind} ${i + 1} · ${route[Number(values?.[0] ?? tripDrafts.get(i)?.[0] ?? 0)]}`, i)));
  select.value = isTrip ? tripIndex : shipmentIndex;
  select.addEventListener('change', () => {
    if (isTrip) tripIndex = Number(select.value);
    else shipmentIndex = Number(select.value);
    openModule(active);
    candidateControls.querySelector('select').focus();
  });
  label.append(select);
  const add = document.createElement('button');
  add.className = 'secondary';
  add.textContent = `Add ${kind.toLowerCase()}`;
  add.addEventListener('click', () => {
    const next = [...(isTrip ? sampleTrips[0] : sampleShipments[0])];
    if (!isTrip) {
      next[6] = '';
      next[7] = 2;
    }
    candidates.push(next);
    if (isTrip) tripIndex = candidates.length - 1;
    else shipmentIndex = candidates.length - 1;
    approvedPair = undefined;
    openModule(active);
    controls()[0].focus();
  });
  candidateControls.append(label, add);
}

function renderRanking() {
  const candidates = trips.flatMap((trip, t) => trip ? shipments.flatMap((shipment, s) => {
    const match = evaluateMatch(trip, shipment);
    return match.issues.length ? [] : [{ ...match, t, s, id: `${t}:${s}` }];
  }) : []).sort((a, b) => b.expected - a.expected || a.risk - b.risk);
  const [best, runnerUp] = candidates;
  matchList.replaceChildren();
  const confirmed = candidates.find(match => match.id === approvedPair);
  approval.textContent = confirmed
    ? `Approved in this demo: Trip ${confirmed.t + 1} with Shipment ${confirmed.s + 1}.`
    : '';
  if (!best) {
    matchList.textContent = 'No eligible matches. Review the shipment, available capacity and costs.';
    return;
  }
  candidates.forEach((match, index) => {
    const card = document.createElement('article');
    const heading = document.createElement('h4');
    heading.textContent = `Trip ${match.t + 1} with Shipment ${match.s + 1}`;
    const details = document.createElement('p');
    details.textContent = `${euro.format(match.expected)} expected margin · ${number.format(match.risk * 100)}% pickup delay risk`;
    const reason = document.createElement('p');
    reason.textContent = `${euro.format(match.margin)} before delay cost. ${match.buffer} minutes of pickup buffer. ${match.late} of ${match.total} similar demo pickups ran late.`;
    if (index === 0) {
      const badge = document.createElement('small');
      badge.textContent = 'Recommended';
      card.append(badge);
      reason.textContent += runnerUp && best.expected > runnerUp.expected
        ? ` Highest expected margin, ${euro.format(best.expected - runnerUp.expected)} above the next match.`
        : ' Meets the lane, cargo, capacity and pickup constraints with positive expected margin.';
    }
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = match.id === approvedPair ? 'Approved' : 'Approve match';
    button.disabled = Boolean(confirmed);
    button.addEventListener('click', () => {
      approvedPair = match.id;
      renderRanking();
      approval.setAttribute('tabindex', '-1');
      approval.focus();
    });
    card.append(heading, details, reason, button);
    matchList.append(card);
  });
}

const nav = document.querySelector('#modules');
const form = document.querySelector('#inputs');
const fields = document.querySelector('#fields');
const result = document.querySelector('#result');
const submit = document.querySelector('#submit');
const scenarioButton = document.querySelector('#scenario');
const handoff = document.querySelector('#handoff');
const drafts = new Map();
const tripDrafts = new Map();
const shipmentDrafts = new Map();
let active;

function controls() {
  return Array.from(fields.querySelectorAll('input,select'));
}

function setFields(values = {}) {
  const inputs = controls();
  modules[active].fields.forEach((config, index) => {
    inputs[index].value = values[index] ?? config.value ?? 0;
  });
  updateResult();
}

function openModule(index) {
  active = index;
  const module = modules[index];
  document.querySelector('#module-title').textContent = module.name;
  document.querySelector('#description').textContent = module.description;
  submit.hidden = index !== 5;
  submit.textContent = 'Save and check match';
  scenarioButton.textContent = scenarios[index].label;
  handoff.hidden = index !== 0;
  handoff.textContent = 'Edit shipment passport';
  Array.from(nav.children).forEach((button, i) => button.setAttribute('aria-current', i === index));
  fields.replaceChildren(...module.fields.map(config => {
    const label = document.createElement('label');
    label.textContent = config.label;
    const input = document.createElement(config.options ? 'select' : 'input');
    if (config.options) {
      config.options.forEach((value, j) => input.add(new Option(value, j)));
    } else if (config.min !== undefined) {
      input.type = 'number';
      input.min = config.min;
      if (config.max !== null) input.max = config.max;
      input.step = config.step;
      input.required = true;
    }
    label.append(input);
    return label;
  }));
  recommendations.hidden = index !== 0;
  renderCandidates();
  const values = index === 0 ? tripDrafts.get(tripIndex) ?? trips[tripIndex]
    : index === 5 ? shipmentDrafts.get(shipmentIndex) ?? shipments[shipmentIndex] : drafts.get(index);
  setFields(values);
}

function updateResult() {
  const inputs = controls();
  const raw = inputs.map(input => input.value);
  if (active === 0) tripDrafts.set(tripIndex, raw);
  else if (active === 5) shipmentDrafts.set(shipmentIndex, raw);
  else drafts.set(active, raw);
  const caption = document.createElement('small');
  caption.textContent = active === 5 ? 'Passport preview' : 'Live result';
  const heading = document.createElement('strong');
  if (!form.checkValidity()) {
    heading.textContent = 'Check the highlighted inputs';
    result.dataset.tone = 'review';
    result.replaceChildren(caption, heading);
    if (active === 0) {
      trips[tripIndex] = null;
      renderRanking();
    }
    return;
  }
  const values = inputs.map(input =>
    input.type === 'number' ? input.valueAsNumber : input.tagName === 'SELECT' ? Number(input.value) : input.value.trim());
  if (active === 0) {
    trips[tripIndex] = values;
    candidateControls.querySelector('select').options[tripIndex].textContent = `Trip ${tripIndex + 1} · ${route[values[0]]}`;
    renderRanking();
  }
  const [title, details, review = /needs review/i.test(title), comparison] = modules[active].run(values);
  heading.textContent = title;
  result.dataset.tone = review ? 'review' : 'ready';
  const list = document.createElement('ul');
  details.forEach(detail => {
    const item = document.createElement('li');
    item.textContent = detail;
    list.append(item);
  });
  result.replaceChildren(caption, heading, list);
  if (comparison) {
    const bars = document.createElement('div');
    bars.className = 'comparison';
    const max = Math.max(1, ...comparison.map(([, value]) => value));
    comparison.forEach(([label, value]) => {
      const row = document.createElement('label');
      row.textContent = `${label} · ${number.format(value)}`;
      const meter = document.createElement('meter');
      meter.max = max;
      meter.value = value;
      row.append(meter);
      bars.append(row);
    });
    result.append(bars);
  }
  return values;
}

form.addEventListener('submit', event => {
  event.preventDefault();
  const values = updateResult();
  if (active === 5 && values) {
    shipments[shipmentIndex] = values;
    approvedPair = undefined;
    openModule(0);
    document.querySelector('#module-title').setAttribute('tabindex', '-1');
    document.querySelector('#module-title').focus();
  }
});
function refreshAfterEdit() {
  if (active === 0) approvedPair = undefined;
  updateResult();
}
form.addEventListener('input', refreshAfterEdit);
modules.forEach((module, index) => {
  const button = document.createElement('button');
  button.textContent = module.name;
  button.addEventListener('click', () => openModule(index));
  nav.append(button);
});
document.querySelector('#reset').addEventListener('click', () => {
  if (active === 0) approvedPair = undefined;
  setFields(active === 0 ? sampleTrips[tripIndex] ?? sampleTrips[0]
    : active === 5 ? sampleShipments[shipmentIndex] ?? sampleShipments[0] : undefined);
});
scenarioButton.addEventListener('click', () => {
  if (active === 0) approvedPair = undefined;
  setFields(scenarios[active].overrides);
});
handoff.addEventListener('click', () => {
  openModule(5);
  controls()[0].focus();
});
openModule(0);
