// ============================================================
// Hardcoded Wallet Addresses (Sepolia Testnet)
// Replace these with your own testnet wallet addresses
// ============================================================
const WALLETS = {
  A: {
    address: '0x1234567890abcdef1234567890abcdef12345678',
  },
  B: {
    address: '0xabcdefabcdefabcdefabcdefabcdefabcdefabcd',
  },
};

// Sepolia RPC
const SEPOLIA_RPC = 'https://rpc.sepolia.org';
const SEPOLIA_CHAIN_ID = 11155111;
const ETHERSCAN_BASE = 'https://sepolia.etherscan.io';

let provider;

// ============================================================
// Initialize
// ============================================================
function init() {
  provider = new ethers.providers.JsonRpcProvider(SEPOLIA_RPC);

  document.getElementById('addressA').textContent = WALLETS.A.address;
  document.getElementById('addressB').textContent = WALLETS.B.address;

  refreshBalance('A');
  refreshBalance('B');
  updateDirection();
}

// ============================================================
// Balance
// ============================================================
async function refreshBalance(wallet) {
  const el = document.getElementById('balance' + wallet);
  const dot = document.getElementById('status' + wallet);
  el.textContent = '...';

  try {
    const balance = await provider.getBalance(WALLETS[wallet].address);
    el.textContent = parseFloat(ethers.utils.formatEther(balance)).toFixed(6);
    dot.classList.add('connected');
  } catch (err) {
    el.textContent = 'Error';
    dot.classList.remove('connected');
    console.error('Balance fetch error:', err);
  }
}

// ============================================================
// Direction Arrow
// ============================================================
function updateDirection() {
  const from = document.getElementById('fromWallet').value;
  const to = document.getElementById('toWallet').value;
  const arrow = document.getElementById('directionArrow');

  // Keep from/to different
  if (from === to) {
    document.getElementById('toWallet').value = from === 'A' ? 'B' : 'A';
  }

  const isReverse = document.getElementById('fromWallet').value === 'B';
  arrow.classList.toggle('reverse', isReverse);
}

// ============================================================
// Send Transaction
// ============================================================
async function sendTransaction() {
  const fromId = document.getElementById('fromWallet').value;
  const toId = document.getElementById('toWallet').value;
  const amountStr = document.getElementById('amount').value;
  const sendBtn = document.getElementById('sendBtn');

  // Get private key
  const privKeyInput = document.getElementById('privKey' + fromId);
  const privateKey = privKeyInput.value.trim();

  // Validation
  if (!privateKey) {
    alert('Please enter the private key for Wallet ' + fromId);
    privKeyInput.focus();
    return;
  }

  if (!amountStr || parseFloat(amountStr) <= 0) {
    alert('Please enter a valid amount');
    document.getElementById('amount').focus();
    return;
  }

  const amount = ethers.utils.parseEther(amountStr);
  const toAddress = WALLETS[toId].address;

  // Disable button
  sendBtn.disabled = true;
  sendBtn.innerHTML = '<span class="spinner"></span>Sending...';

  try {
    const wallet = new ethers.Wallet(privateKey, provider);

    // Verify the private key matches the wallet address
    if (wallet.address.toLowerCase() !== WALLETS[fromId].address.toLowerCase()) {
      throw new Error(
        'Private key does not match Wallet ' + fromId + ' address.\n' +
        'Key address: ' + wallet.address + '\n' +
        'Expected: ' + WALLETS[fromId].address
      );
    }

    // Estimate gas
    const gasEstimate = await provider.estimateGas({
      from: wallet.address,
      to: toAddress,
      value: amount,
    });

    const gasPrice = await provider.getGasPrice();
    const gasCostEth = ethers.utils.formatEther(gasEstimate.mul(gasPrice));
    document.getElementById('gasEstimate').textContent = gasCostEth + ' ETH';

    // Build and send transaction
    const tx = await wallet.sendTransaction({
      to: toAddress,
      value: amount,
      gasLimit: gasEstimate,
    });

    addLogEntry({
      hash: tx.hash,
      from: fromId,
      to: toId,
      amount: amountStr,
      status: 'pending',
    });

    sendBtn.innerHTML = '<span class="spinner"></span>Waiting for confirmation...';

    // Wait for confirmation
    const receipt = await tx.wait(1);

    updateLogEntry(tx.hash, receipt.status === 1 ? 'confirmed' : 'failed');

    // Refresh balances
    refreshBalance('A');
    refreshBalance('B');

  } catch (err) {
    console.error('Transaction error:', err);
    const reason = err.reason || err.message || 'Unknown error';
    addLogEntry({
      hash: null,
      from: fromId,
      to: toId,
      amount: amountStr,
      status: 'failed',
      error: reason,
    });
  } finally {
    sendBtn.disabled = false;
    sendBtn.innerHTML = 'Send Transaction';
  }
}

// ============================================================
// Transaction Log
// ============================================================
function addLogEntry({ hash, from, to, amount, status, error }) {
  const log = document.getElementById('txLog');
  const empty = log.querySelector('.log-empty');
  if (empty) empty.remove();

  const entry = document.createElement('div');
  entry.className = 'tx-entry';
  if (hash) entry.setAttribute('data-hash', hash);

  const time = new Date().toLocaleTimeString();

  entry.innerHTML =
    '<div class="tx-info">' + time + ' &mdash; Wallet ' + from + ' &rarr; Wallet ' + to + ' &mdash; ' + amount + ' ETH</div>' +
    (hash
      ? '<div class="tx-hash"><a href="' + ETHERSCAN_BASE + '/tx/' + hash + '" target="_blank" rel="noopener">' + hash + '</a></div>'
      : '') +
    '<div class="tx-status ' + status + '">' +
      status.charAt(0).toUpperCase() + status.slice(1) +
      (error ? ': ' + escapeHtml(error) : '') +
    '</div>';

  log.prepend(entry);
}

function updateLogEntry(hash, newStatus) {
  const entry = document.querySelector('[data-hash="' + hash + '"]');
  if (!entry) return;

  const statusEl = entry.querySelector('.tx-status');
  statusEl.className = 'tx-status ' + newStatus;
  statusEl.textContent = newStatus.charAt(0).toUpperCase() + newStatus.slice(1);
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// ============================================================
// Boot
// ============================================================
window.addEventListener('DOMContentLoaded', init);
