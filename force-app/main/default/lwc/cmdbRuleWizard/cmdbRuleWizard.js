import { LightningElement, track } from 'lwc';

const FLAG_OPTIONS = [
    { label: 'Select Flag', value: '' },
    { label: 'Non Compliant', value: 'non_compliant' },
    { label: 'Incomplete', value: 'incomplete' },
    { label: 'Stale (incorrect)', value: 'stale' }
];

const ACTION_WHEN_OPTIONS = [
    { label: 'All of conditions are met (AND)', value: 'AND' },
    { label: 'Any of conditions are met (OR)', value: 'OR' }
];

const RESOURCE_OPTIONS = [
    { label: 'Select', value: '' },
    { label: 'CI Type', value: 'CI Type' },
    { label: 'Status', value: 'Status' },
    { label: 'Component', value: 'Component' },
    { label: 'Last scan', value: 'Last scan' }
];

const OPERATOR_OPTIONS = [
    { label: 'Select', value: '' },
    { label: 'Equals', value: 'Equals' },
    { label: 'Not Equals', value: 'Not Equals' },
    { label: 'Greater Than', value: 'greater_than' },
    { label: 'Less Than', value: 'less_than' }
];

const VALUE_OPTIONS = [
    { label: 'Select value', value: '' },
    { label: 'Laptop', value: 'Laptop' },
    { label: 'In Use', value: 'In Use' },
    { label: 'Anti virus', value: 'Anti virus' },
    { label: '1 week', value: '1 week' }
];

const INITIAL_AGENT_MESSAGE = {
    id: 'agent-init',
    isAgent: true,
    text: 'Hi! Tell me how you\'d like to filter your data and I\'ll set up the conditions for you. You have 3 options -',
    containerClass: '',
    options: [
        { label: 'Non Compliant', value: 'non_compliant', checked: true },
        { label: 'Incomplete', value: 'incomplete', checked: false },
        { label: 'Stale', value: 'stale', checked: false }
    ],
    showApplyCancel: false
};

let _conditionId = 1;
let _groupId = 1;
let _msgId = 2;

const newCondition = (overrides = {}) => ({
    id: `c${_conditionId++}`,
    resource: '',
    operator: '',
    value: '',
    showAnd: false,
    ...overrides
});

const newGroup = (isNested = false) => ({
    id: `g${_groupId++}`,
    isNested,
    actionWhen: 'AND',
    conditions: [newCondition()],
    showConnector: false,
    boxClass: isNested ? 'slds-box slds-box_x-small slds-m-bottom_small' : ''
});

export default class CmdbRuleWizard extends LightningElement {
    @track currentStep = 1;
    @track ruleName = '';
    @track ruleDescription = '';
    @track ruleEnabled = true;
    @track selectedFlag = '';
    @track actionWhen = 'AND';
    @track conditionGroups = [newGroup(false)];
    @track showAgentforce = true;
    @track chatMessages = [{ ...INITIAL_AGENT_MESSAGE }];
    @track agentInput = '';

    // Options passed to template
    get flagOptions() { return FLAG_OPTIONS; }
    get actionWhenOptions() { return ACTION_WHEN_OPTIONS; }
    get resourceOptions() { return RESOURCE_OPTIONS; }
    get operatorOptions() { return OPERATOR_OPTIONS; }
    get valueOptions() { return VALUE_OPTIONS; }

    // Step visibility
    get isStep1() { return this.currentStep === 1; }
    get isStep2() { return this.currentStep === 2; }
    get isStep3() { return this.currentStep === 3; }

    // Footer button visibility
    get showBack() { return this.currentStep > 1; }
    get showCancel() { return true; }
    get showNext() { return this.currentStep < 3; }
    get showSave() { return this.currentStep === 3; }

    get steps() {
        const defs = [
            { id: 1, label: 'Define Your Rule' },
            { id: 2, label: 'Define Criteria' },
            { id: 3, label: 'Summary' }
        ];
        return defs.map(s => ({
            ...s,
            completed: s.id < this.currentStep,
            active: s.id === this.currentStep,
            iconClass: this._stepIconClass(s.id),
            buttonClass: s.id <= this.currentStep ? 'wizard-step-button' : 'wizard-step-button slds-is-disabled',
            ariaCurrent: s.id === this.currentStep ? 'step' : null,
            ariaLabel: `${s.label}${s.id < this.currentStep ? ', completed' : s.id === this.currentStep ? ', current' : ''}`,
            labelClass: s.id === this.currentStep
                ? 'slds-text-body_regular slds-text-color_brand'
                : s.id < this.currentStep
                    ? 'slds-text-body_regular slds-text-color_success'
                    : 'slds-text-body_regular slds-text-color_weak'
        }));
    }

    _stepIconClass(stepId) {
        if (stepId < this.currentStep) return 'step-icon step-icon--complete';
        if (stepId === this.currentStep) return 'step-icon step-icon--active';
        return 'step-icon step-icon--inactive';
    }

    get resultingExpression() {
        if (!this.selectedFlag) {
            return 'The resulting expression will appear here. You can use Agentforce as well to type in your condition';
        }
        const flagLabel = FLAG_OPTIONS.find(f => f.value === this.selectedFlag)?.label || '';
        const parts = [];
        this.conditionGroups.forEach(group => {
            if (group.isNested) {
                const nested = group.conditions
                    .filter(c => c.resource && c.operator && c.value)
                    .map(c => `${c.resource} ${c.operator} '${c.value}'`)
                    .join(` ${group.actionWhen} `);
                if (nested) parts.push(`(( ${nested} ))`);
            } else {
                group.conditions
                    .filter(c => c.resource && c.operator && c.value)
                    .forEach(c => parts.push(`${c.resource} == '${c.value}'`));
            }
        });
        const expr = parts.join(` ${this.actionWhen} `);
        return `Mark a CI as ${flagLabel}${expr ? ` when ${expr}` : ''}`;
    }

    get naturalLanguageSummary() {
        const conditions = [];
        this.conditionGroups.forEach(group => {
            group.conditions
                .filter(c => c.resource && c.value)
                .forEach(c => conditions.push(`${c.resource} is "${c.value}"`));
        });
        if (!conditions.length) return '';
        const flag = FLAG_OPTIONS.find(f => f.value === this.selectedFlag)?.label || '';
        return `If a ${conditions.join(' but ')} mark the CI as ${flag}`;
    }

    // ── Step navigation ──────────────────────────────────────────
    handleNext() {
        if (this.currentStep < 3) this.currentStep += 1;
    }

    handleBack() {
        if (this.currentStep > 1) this.currentStep -= 1;
    }

    handleCancel() {
        this.dispatchEvent(new CustomEvent('cancel'));
    }

    handleSave() {
        const payload = {
            ruleName: this.ruleName,
            ruleDescription: this.ruleDescription,
            ruleEnabled: this.ruleEnabled,
            selectedFlag: this.selectedFlag,
            actionWhen: this.actionWhen,
            conditionGroups: JSON.parse(JSON.stringify(this.conditionGroups)),
            resultingExpression: this.resultingExpression
        };
        this.dispatchEvent(new CustomEvent('save', { detail: payload }));
    }

    handleStepClick(event) {
        const step = parseInt(event.currentTarget.dataset.step, 10);
        if (step < this.currentStep) this.currentStep = step;
    }

    // ── Step 1 handlers ─────────────────────────────────────────
    handleRuleNameChange(event) { this.ruleName = event.target.value; }
    handleDescriptionChange(event) { this.ruleDescription = event.target.value; }
    handleEnabledToggle(event) { this.ruleEnabled = event.target.checked; }

    // ── Step 2 handlers ─────────────────────────────────────────
    handleFlagChange(event) { this.selectedFlag = event.detail.value; }
    handleActionWhenChange(event) { this.actionWhen = event.detail.value; }

    handleGroupActionWhenChange(event) {
        const groupId = event.target.dataset.groupId;
        const group = this.conditionGroups.find(g => g.id === groupId);
        if (group) group.actionWhen = event.detail.value;
    }

    handleConditionChange(event) {
        const { groupId, conditionId, field } = event.target.dataset;
        const group = this.conditionGroups.find(g => g.id === groupId);
        if (!group) return;
        const condition = group.conditions.find(c => c.id === conditionId);
        if (condition) condition[field] = event.detail.value;
    }

    handleRemoveCondition(event) {
        const { groupId, conditionId } = event.currentTarget.dataset;
        const group = this.conditionGroups.find(g => g.id === groupId);
        if (!group) return;
        group.conditions = group.conditions.filter(c => c.id !== conditionId);
        this._refreshConditionAnds(group);
        // Remove empty groups
        if (group.conditions.length === 0 && group.isNested) {
            this.conditionGroups = this.conditionGroups.filter(g => g.id !== groupId);
            this._refreshGroupConnectors();
        }
    }

    handleAddConditionToRoot() {
        const rootGroup = this.conditionGroups.find(g => !g.isNested);
        if (rootGroup) {
            rootGroup.conditions.push(newCondition({ showAnd: rootGroup.conditions.length > 0 }));
        }
    }

    handleAddCondition(event) {
        const groupId = event.currentTarget.dataset.groupId;
        const group = this.conditionGroups.find(g => g.id === groupId);
        if (group) {
            group.conditions.push(newCondition({ showAnd: group.conditions.length > 0 }));
        }
    }

    handleAddGroup() {
        const nested = newGroup(true);
        nested.showConnector = this.conditionGroups.length > 0;
        this.conditionGroups = [...this.conditionGroups, nested];
    }

    _refreshConditionAnds(group) {
        group.conditions = group.conditions.map((c, i) => ({ ...c, showAnd: i > 0 }));
    }

    _refreshGroupConnectors() {
        this.conditionGroups = this.conditionGroups.map((g, i) => ({ ...g, showConnector: i > 0 }));
    }

    // ── Agentforce panel ────────────────────────────────────────
    handleAgentforceToggle() { this.showAgentforce = !this.showAgentforce; }
    handleCloseAgentforce() { this.showAgentforce = false; }
    handleAgentInputChange(event) { this.agentInput = event.target.value; }

    handleAgentInputKeydown(event) {
        if (event.key === 'Enter' && this.agentInput.trim()) {
            this._sendUserMessage(this.agentInput.trim());
            this.agentInput = '';
        }
    }

    handleAgentSend() {
        if (this.agentInput.trim()) {
            this._sendUserMessage(this.agentInput.trim());
            this.agentInput = '';
        }
    }

    handleAgentOptionSelect(event) {
        const value = event.target.value;
        const msgId = event.target.dataset.msgId;
        const msg = this.chatMessages.find(m => m.id === msgId);
        if (msg && msg.options) {
            msg.options = msg.options.map(o => ({ ...o, checked: o.value === value }));
        }
    }

    handleAgentApply(event) {
        const msgId = event.currentTarget.dataset.msgId;
        const msg = this.chatMessages.find(m => m.id === msgId);
        if (msg) msg.showApplyCancel = false;
        this._addAgentMessage('Your conditions have been applied. Type "complete" to proceed to the summary.');
    }

    handleAgentCancel(event) {
        const msgId = event.currentTarget.dataset.msgId;
        const msg = this.chatMessages.find(m => m.id === msgId);
        if (msg) msg.showApplyCancel = false;
    }

    _sendUserMessage(text) {
        this.chatMessages = [...this.chatMessages, {
            id: `msg-${_msgId++}`,
            isAgent: false,
            text,
            containerClass: ''
        }];
        // Simulate agent response
        setTimeout(() => { this._handleAgentResponse(text); }, 400);
    }

    _addAgentMessage(text, options = null, showApplyCancel = false) {
        this.chatMessages = [...this.chatMessages, {
            id: `msg-${_msgId++}`,
            isAgent: true,
            text,
            containerClass: '',
            options,
            showApplyCancel
        }];
    }

    _handleAgentResponse(userText) {
        const lower = userText.toLowerCase();
        if (lower.includes('condition') || lower.includes('laptop') || lower.includes('apply')) {
            this._addAgentMessage(
                'I will add the conditions based on your input. Note: Anytime your condition is complete, please type "complete" so I can summarize your condition.',
                null,
                true
            );
        } else if (lower.includes('complete')) {
            const summary = this.naturalLanguageSummary || this.resultingExpression;
            this._addAgentMessage(`Thanks! To summarize: "${summary}". You can go to the next section to see the complete summary and resulting expression.`);
        } else {
            this._addAgentMessage('Thank you, please type in your condition.');
        }
    }
}
