const http = require('node:http');

// A fresh ledger per run, never exposed to Verfix.
module.exports = function checkout(name) {
  const orders = [];
  const server = http.createServer((req, res) => {
    if (req.method === 'POST' && req.url === '/orders') {
      if (name === 'rejected') return res.writeHead(503).end();
      const total = name === 'wrong-total' ? 100 : 80;
      orders.push(total);
      if (name === 'duplicate') orders.push(total);
      return res.writeHead(201).end(String(total));
    }
    if (req.url === '/history') return res.end(JSON.stringify(orders));
    if (req.url !== '/') return res.writeHead(204).end();
    res.setHeader('Content-Type', 'text/html');
    res.end(`<!doctype html><title>Checkout</title>
      <h1>Desk lamp — $100</h1>
      <label>Discount <input id="code"></label>
      <button>Place order</button><section id="receipt"></section><h2>Order history</h2><ul id="history"></ul>
      <script>
        document.querySelector('button').onclick = async () => {
          if (document.querySelector('#code').value !== 'SAVE20' || ${name === 'noop'}) return;
          const response = await fetch('/orders', { method: 'POST' });
          if (!response.ok) return;
          const total = await response.text();
          const history = await (await fetch('/history')).json();
          document.querySelector('#history').innerHTML = history.map(value => '<li>$' + value + '</li>').join('');
          setTimeout(() => {
            document.querySelector('#receipt').innerHTML = '<p>Paid $' + total + '</p>';
          }, ${name === 'delayed' ? 1500 : 0});
        };
      </script>`);
  });
  return { server, orders };
};
