/**
 * Brain Control Center - Main Dashboard Controller
 * Manages UI rendering, service status, and real-time updates
 */

class Dashboard {
  constructor() {
    this.services = [];
    this.commands = [];
    this.activityLog = [];
    this.maxActivityItems = 20;
    this.wsConnection = null;
    this.apiBase = '';
    this.refreshInterval = 30000; // 30 seconds
  }

  /**
   * Initialize dashboard
   */
  async init() {
    await this.loadServices();
    await this.loadCommands();
    this.renderServiceWidgets();
    this.renderQuickActions();
    this.setupEventListeners();
    this.startStatusPolling();
    this.attemptWebSocketConnection();
  }

  /**
   * Load services configuration from API
   */
  async loadServices() {
    try {
      const response = await fetch(`${this.apiBase}/api/dashboard/services`);
      this.services = await response.json();
      this.updateSystemStatus();
    } catch (error) {
      console.error('Failed to load services:', error);
      this.showToast('Failed to load services', 'error');
      this.setSystemStatus('error');
    }
  }

  /**
   * Load commands from API
   */
  async loadCommands() {
    try {
      const response = await fetch(`${this.apiBase}/api/dashboard/commands`);
      this.commands = await response.json();
    } catch (error) {
      console.error('Failed to load commands:', error);
    }
  }

  /**
   * Render service widgets
   */
  renderServiceWidgets() {
    const container = document.getElementById('servicesGrid');
    container.innerHTML = '';

    this.services.forEach((service) => {
      const widget = this.createServiceWidget(service);
      container.appendChild(widget);
    });
  }

  /**
   * Create a service widget element
   */
  createServiceWidget(service) {
    const div = document.createElement('div');
    div.className = 'service-widget';
    div.dataset.serviceId = service.id;

    const isOnline = service.status === 'online';
    const statusClass = isOnline ? 'online' : 'offline';

    div.innerHTML = `
      <div class="widget-header">
        <div class="widget-icon">${service.icon || '⚙️'}</div>
        <div class="widget-title">
          <div class="widget-name">${service.name}</div>
          <div class="widget-description">${service.description}</div>
        </div>
        <div class="widget-status ${statusClass}">
          <span>●</span>
          <span>${isOnline ? 'Online' : 'Offline'}</span>
        </div>
      </div>

      ${this.renderMetrics(service)}
      ${this.renderControls(service)}
    `;

    return div;
  }

  /**
   * Render service metrics
   */
  renderMetrics(service) {
    if (!service.metrics || service.metrics.length === 0) {
      return '';
    }

    let html = '<div class="widget-metrics">';
    service.metrics.forEach((metric) => {
      const percentage = metric.percentage || 0;
      html += `
        <div class="metric">
          <div class="metric-label">${metric.label}</div>
          <div class="metric-value">${metric.value}</div>
          ${metric.percentage ? `<div class="metric-bar"><div class="metric-bar-fill" style="width: ${percentage}%"></div></div>` : ''}
        </div>
      `;
    });
    html += '</div>';
    return html;
  }

  /**
   * Render control buttons for service
   */
  renderControls(service) {
    const commands = this.commands.filter((cmd) => cmd.service === service.id);
    if (commands.length === 0) {
      return '';
    }

    let html = '<div class="widget-controls">';
    commands.slice(0, 4).forEach((cmd) => {
      html += `
        <button 
          class="control-btn" 
          data-command-id="${cmd.id}" 
          title="${cmd.description}"
        >
          ${cmd.icon || '▶️'} ${cmd.label}
        </button>
      `;
    });
    html += '</div>';
    return html;
  }

  /**
   * Render quick action buttons
   */
  renderQuickActions() {
    const container = document.getElementById('actionsContainer');
    container.innerHTML = '';

    const quickCommands = this.commands.filter(
      (cmd) => cmd.category === 'workflows' || cmd.category === 'system'
    );

    quickCommands.forEach((cmd) => {
      const btn = document.createElement('button');
      btn.className = 'action-btn';
      btn.dataset.commandId = cmd.id;
      btn.innerHTML = `
        <div class="action-icon">${cmd.icon || '⚡'}</div>
        <div class="action-label">${cmd.label}</div>
      `;
      btn.addEventListener('click', () => this.executeCommand(cmd.id));
      container.appendChild(btn);
    });
  }

  /**
   * Setup event listeners
   */
  setupEventListeners() {
    // Command palette
    document.getElementById('cmdPaletteBtn').addEventListener('click', () => {
      this.openCommandPalette();
    });

    // Modal close buttons
    document.getElementById('modalClose').addEventListener('click', () => {
      this.closeCommandPalette();
    });

    document.getElementById('executionModalClose').addEventListener('click', () => {
      this.closeExecutionModal();
    });

    // Execute buttons
    document.getElementById('executeSubmitBtn').addEventListener('click', () => {
      this.submitExecution();
    });

    document.getElementById('executeCancelBtn').addEventListener('click', () => {
      this.closeExecutionModal();
    });

    // Control buttons delegation
    document.getElementById('servicesGrid').addEventListener('click', (e) => {
      const btn = e.target.closest('.control-btn');
      if (btn) {
        this.executeCommand(btn.dataset.commandId);
      }
    });

    // Command palette input
    const input = document.getElementById('commandInput');
    input.addEventListener('input', (e) => {
      this.filterCommands(e.target.value);
    });

    input.addEventListener('keydown', (e) => {
      this.handleCommandPaletteKeydown(e);
    });

    // Close modal on escape
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        this.closeCommandPalette();
        this.closeExecutionModal();
      }
    });

    // Open command palette on Cmd+K
    document.addEventListener('keydown', (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        this.openCommandPalette();
      }
    });
  }

  /**
   * Open command palette
   */
  openCommandPalette() {
    const modal = document.getElementById('commandPaletteModal');
    modal.classList.remove('hidden');
    document.getElementById('commandInput').focus();
    this.renderCommandList(this.commands);
  }

  /**
   * Close command palette
   */
  closeCommandPalette() {
    const modal = document.getElementById('commandPaletteModal');
    modal.classList.add('hidden');
  }

  /**
   * Render command list
   */
  renderCommandList(commands) {
    const container = document.getElementById('commandList');
    container.innerHTML = '';

    commands.forEach((cmd, index) => {
      const div = document.createElement('div');
      div.className = 'command-item';
      if (index === 0) div.classList.add('selected');
      div.dataset.commandId = cmd.id;
      div.innerHTML = `
        <div class="command-item-icon">${cmd.icon || '⚡'}</div>
        <div class="command-item-content">
          <div class="command-item-title">${cmd.label}</div>
          <div class="command-item-desc">${cmd.description}</div>
        </div>
      `;
      div.addEventListener('click', () => {
        this.executeCommand(cmd.id);
      });
      container.appendChild(div);
    });
  }

  /**
   * Filter commands in palette
   */
  filterCommands(query) {
    const filtered = this.commands.filter(
      (cmd) =>
        cmd.label.toLowerCase().includes(query.toLowerCase()) ||
        cmd.description.toLowerCase().includes(query.toLowerCase()) ||
        cmd.category.toLowerCase().includes(query.toLowerCase())
    );
    this.renderCommandList(filtered);
  }

  /**
   * Handle command palette keyboard navigation
   */
  handleCommandPaletteKeydown(e) {
    const items = document.querySelectorAll('.command-item');
    const selected = document.querySelector('.command-item.selected');
    const currentIndex = Array.from(items).indexOf(selected);

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      const nextIndex = (currentIndex + 1) % items.length;
      this.setSelectedCommand(items[nextIndex]);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      const prevIndex = (currentIndex - 1 + items.length) % items.length;
      this.setSelectedCommand(items[prevIndex]);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (selected) {
        this.executeCommand(selected.dataset.commandId);
      }
    }
  }

  /**
   * Set selected command in palette
   */
  setSelectedCommand(item) {
    document.querySelectorAll('.command-item').forEach((el) => {
      el.classList.remove('selected');
    });
    item.classList.add('selected');
    item.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  /**
   * Execute a command
   */
  async executeCommand(commandId) {
    const command = this.commands.find((c) => c.id === commandId);
    if (!command) return;

    this.closeCommandPalette();

    // If command has params, show execution modal
    if (command.params && command.params.length > 0) {
      this.showExecutionModal(command);
    } else {
      // Execute directly
      await this.submitCommandExecution(command, {});
    }
  }

  /**
   * Show execution modal for command with parameters
   */
  showExecutionModal(command) {
    const modal = document.getElementById('executionModal');
    const title = document.getElementById('executionTitle');
    const content = document.getElementById('executionContent');

    title.textContent = command.label;
    content.innerHTML = '';

    this.currentCommand = command;

    command.params.forEach((param) => {
      const div = document.createElement('div');
      div.style.marginBottom = '15px';

      const label = document.createElement('label');
      label.textContent = param.label;
      label.style.display = 'block';
      label.style.marginBottom = '5px';
      label.style.fontWeight = '600';

      let input;

      if (param.type === 'select') {
        input = document.createElement('select');
        input.dataset.paramName = param.name;
        if (param.options && param.options.length > 0) {
          param.options.forEach((opt) => {
            const option = document.createElement('option');
            option.value = opt.id || opt;
            option.textContent = opt.name || opt;
            input.appendChild(option);
          });
        }
      } else if (param.type === 'textarea') {
        input = document.createElement('textarea');
        input.dataset.paramName = param.name;
        input.rows = 4;
        input.placeholder = param.default || '';
      } else {
        input = document.createElement('input');
        input.type = param.type || 'text';
        input.data paramName = param.name;
        input.placeholder = param.default || '';
      }

      input.required = param.required;
      input.style.width = '100%';
      input.style.padding = '8px';
      input.style.borderRadius = '6px';
      input.style.border = '1px solid #3d4563';
      input.style.background = '#252b48';
      input.style.color = '#e8eef7';
      input.style.fontSize = '14px';

      div.appendChild(label);
      div.appendChild(input);
      content.appendChild(div);
    });

    modal.classList.remove('hidden');
  }

  /**
   * Close execution modal
   */
  closeExecutionModal() {
    const modal = document.getElementById('executionModal');
    modal.classList.add('hidden');
    this.currentCommand = null;
  }

  /**
   * Submit command execution
   */
  async submitExecution() {
    if (!this.currentCommand) return;

    const params = {};
    document.querySelectorAll('#executionContent input, #executionContent select, #executionContent textarea').forEach(
      (input) => {
        params[input.dataset.paramName] = input.value;
      }
    );

    await this.submitCommandExecution(this.currentCommand, params);
    this.closeExecutionModal();
  }

  /**
   * Submit command execution to API
   */
  async submitCommandExecution(command, params) {
    try {
      this.addActivityLog({
        title: command.label,
        status: 'pending',
        timestamp: new Date(),
      });

      const response = await fetch(`${this.apiBase}/api/command/execute`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ commandId: command.id, params }),
      });

      const result = await response.json();

      if (result.success) {
        this.showToast(`${command.label} executed successfully`, 'success');
        this.addActivityLog({
          title: command.label,
          status: 'success',
          details: `Completed in ${result.duration}ms`,
          timestamp: new Date(),
        });
      } else {
        throw new Error(result.error || 'Execution failed');
      }
    } catch (error) {
      this.showToast(`Error: ${error.message}`, 'error');
      this.addActivityLog({
        title: command.label,
        status: 'error',
        details: error.message,
        timestamp: new Date(),
      });
    }
  }

  /**
   * Add item to activity log
   */
  addActivityLog(item) {
    this.activityLog.unshift(item);
    if (this.activityLog.length > this.maxActivityItems) {
      this.activityLog.pop();
    }
    this.renderActivityLog();
  }

  /**
   * Render activity log
   */
  renderActivityLog() {
    const container = document.getElementById('activityLog');
    container.innerHTML = '';

    this.activityLog.forEach((item) => {
      const div = document.createElement('div');
      div.className = 'activity-item';

      const statusClass = item.status === 'success' ? 'success' : item.status === 'error' ? 'error' : 'pending';

      div.innerHTML = `
        <div class="activity-status ${statusClass}"></div>
        <div class="activity-content">
          <div class="activity-title">${item.title}</div>
          <div class="activity-time">${item.timestamp.toLocaleTimeString()}</div>
          ${item.details ? `<div class="activity-details">${item.details}</div>` : ''}
        </div>
      `;

      container.appendChild(div);
    });
  }

  /**
   * Show toast notification
   */
  showToast(message, type = 'info') {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.className = `toast ${type}`;
    toast.classList.remove('hidden');

    setTimeout(() => {
      toast.classList.add('hidden');
    }, 4000);
  }

  /**
   * Update system status
   */
  updateSystemStatus() {
    const onlineCount = this.services.filter((s) => s.status === 'online').length;
    const allOnline = onlineCount === this.services.length;

    this.setSystemStatus(allOnline ? 'online' : 'partial');
  }

  /**
   * Set system status indicator
   */
  setSystemStatus(status) {
    const indicator = document.getElementById('systemStatus');
    const text = document.getElementById('statusText');

    indicator.className = 'status-indicator';

    if (status === 'online') {
      text.textContent = 'All Systems Online';
      indicator.classList.remove('error', 'loading');
    } else if (status === 'partial') {
      text.textContent = 'Some Services Down';
      indicator.classList.add('loading');
    } else {
      text.textContent = 'System Error';
      indicator.classList.add('error');
    }
  }

  /**
   * Start polling service status
   */
  startStatusPolling() {
    setInterval(() => {
      this.loadServices();
    }, this.refreshInterval);
  }

  /**
   * Attempt WebSocket connection for real-time updates
   */
  attemptWebSocketConnection() {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws`;

    try {
      this.wsConnection = new WebSocket(wsUrl);

      this.wsConnection.onopen = () => {
        console.log('WebSocket connected');
      };

      this.wsConnection.onmessage = (event) => {
        const data = JSON.parse(event.data);
        this.handleWebSocketMessage(data);
      };

      this.wsConnection.onclose = () => {
        console.log('WebSocket disconnected');
        // Reconnect after delay
        setTimeout(() => this.attemptWebSocketConnection(), 5000);
      };

      this.wsConnection.onerror = (error) => {
        console.error('WebSocket error:', error);
      };
    } catch (error) {
      console.error('WebSocket connection failed:', error);
    }
  }

  /**
   * Handle WebSocket message
   */
  handleWebSocketMessage(data) {
    if (data.type === 'service:status') {
      const service = this.services.find((s) => s.id === data.serviceId);
      if (service) {
        service.status = data.status;
        service.metrics = data.metrics || service.metrics;
        this.renderServiceWidgets();
      }
    } else if (data.type === 'command:executed') {
      this.addActivityLog({
        title: data.commandLabel,
        status: data.success ? 'success' : 'error',
        details: `Completed in ${data.duration}ms`,
        timestamp: new Date(),
      });
    }
  }
}

// Initialize dashboard when DOM is ready
document.addEventListener('DOMContentLoaded', async () => {
  const dashboard = new Dashboard();
  await dashboard.init();
});
