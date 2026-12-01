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
let passport = [0, 1800, 12, 0, 14, 17, 'DDT-1042', 0];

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
    description: 'Check a shipment against a scheduled return trip and see what the extra load could earn.',
    fields: [choice('Truck lane', ...route), field('Spare payload (kg)', 2500), field('Spare volume (m³)', 18),
      choice('Truck type', ...cargo), field('Planned pickup (hour)', 15, 0, 23),
      field('Revenue (€)', 340), field('Added cost (€)', 105), field('Platform fee (€)', 35)],
    run([corridor, weight, volume, vehicle, hour, revenue, cost, fee]) {
      const [trip, load, size, type, start, end] = passport;
      const issues = passportIssues(passport);
      if (corridor !== trip) issues.push('Choose a truck lane that matches the shipment direction.');
      if (load > weight || size > volume) issues.push('Choose a truck with enough spare weight and volume capacity.');
      if (type !== vehicle) issues.push('Choose a truck suited to the cargo type.');
      if (hour < start || hour > end) issues.push('Move pickup into the shipment window.');
      const margin = revenue - cost - fee;
      if (margin <= 0) issues.push('Revenue must exceed added costs and fees.');
      return [issues.length ? 'Match needs review' : 'Match ready for approval',
        [`Estimated margin ${euro.format(margin)}`,
          `Shipment: ${route[trip]} · ${number.format(load)} kg · ${number.format(size)} m³ · ${cargo[type]}`, ...issues]];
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
const nav = document.querySelector('#modules');
const form = document.querySelector('#inputs');
const fields = document.querySelector('#fields');
const result = document.querySelector('#result');
const submit = document.querySelector('#submit');
const scenarioButton = document.querySelector('#scenario');
const handoff = document.querySelector('#handoff');
const drafts = new Map();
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
  setFields(drafts.get(index));
}

function updateResult() {
  const inputs = controls();
  drafts.set(active, inputs.map(input => input.value));
  const caption = document.createElement('small');
  caption.textContent = active === 5 ? 'Passport preview' : 'Live result';
  const heading = document.createElement('strong');
  if (!form.checkValidity()) {
    heading.textContent = 'Check the highlighted inputs';
    result.dataset.tone = 'review';
    result.replaceChildren(caption, heading);
    return;
  }
  const values = inputs.map(input =>
    input.type === 'number' ? input.valueAsNumber : input.tagName === 'SELECT' ? Number(input.value) : input.value.trim());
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
    passport = values;
    openModule(0);
    document.querySelector('#module-title').setAttribute('tabindex', '-1');
    document.querySelector('#module-title').focus();
  }
});
form.addEventListener('input', updateResult);
modules.forEach((module, index) => {
  const button = document.createElement('button');
  button.textContent = module.name;
  button.addEventListener('click', () => openModule(index));
  nav.append(button);
});
document.querySelector('#reset').addEventListener('click', () => setFields());
scenarioButton.addEventListener('click', () => setFields(scenarios[active].overrides));
handoff.addEventListener('click', () => {
  openModule(5);
  controls()[0].focus();
});
openModule(0);
