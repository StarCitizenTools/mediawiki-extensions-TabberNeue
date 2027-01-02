/**
 * VisualEditor UserInterface MWTabberBaseDialog class.
 *
 * Base class for Tabber and TabberTransclude dialogs.
 *
 * A tab is an object with a `label`, a `level`, and what else the subclass needs.
 * Each has a tab panel, which holds that object as `tab`, and as `inputs` the inputs
 * for its properties, by their names.
 *
 * @class
 * @abstract
 * @extends ve.ui.MWExtensionDialog
 *
 * @constructor
 * @param {Object} [config] Configuration options
 */
ve.ui.MWTabberBaseDialog = function VeUiMWTabberBaseDialog() {
	// Parent constructor
	ve.ui.MWTabberBaseDialog.super.apply( this, arguments );

	// Properties
	this.tabPanels = [];
	// Whether the tag's `default` attribute pointed to a tab when the dialog opened.
	this.hadDefaultTab = false;
};

/* Inheritance */

OO.inheritClass( ve.ui.MWTabberBaseDialog, ve.ui.MWExtensionDialog );

/* Static Properties */

ve.ui.MWTabberBaseDialog.static.size = 'larger';

/**
 * Highest level a tab can have, where 0 is a main tab. Above 0, tabs can have
 * subtabs.
 */
ve.ui.MWTabberBaseDialog.static.maxLevel = 0;

/**
 * Names of the inputs of a tab panel that have to be valid, most important first.
 */
ve.ui.MWTabberBaseDialog.static.validatedInputs = [ 'label' ];

ve.ui.MWTabberBaseDialog.static.actions = [
	{
		action: 'save',
		label: OO.ui.deferMsg( 'visualeditor-dialog-action-apply' ),
		flags: [ 'progressive', 'primary' ],
		modes: [ 'edit', 'insert' ]
	},
	{
		action: 'cancel',
		label: OO.ui.deferMsg( 'visualeditor-dialog-action-cancel' ),
		flags: [ 'safe', 'close' ],
		modes: [ 'edit', 'insert' ]
	}
];

/* Methods */

/**
 * @inheritdoc
 */
ve.ui.MWTabberBaseDialog.prototype.initialize = function () {
	// Parent method
	ve.ui.MWTabberBaseDialog.super.prototype.initialize.call( this );

	// List of tabs
	this.outline = new ve.ui.MWTabberOutlineWidget( {
		maxLevel: this.constructor.static.maxLevel
	} );
	this.outline.connect( this, {
		select: 'onTabSelect',
		move: 'moveTab',
		choose: 'focusSelectedTab'
	} );

	// "Add Tab" button
	this.addTabButton = new OO.ui.ButtonWidget( {
		icon: 'add',
		label: OO.ui.deferMsg( 'tabberneue-visualeditor-mwtabberdialog-addtab' ),
		framed: false,
		classes: [ 've-ui-mwTabberDialog-addTab' ]
	} );
	this.addTabButton.connect( this, { click: 'onAddTabClick' } );

	const $outlinePane = $( '<div>' )
		.addClass( 've-ui-mwTabberDialog-outlinePane' )
		.append( this.outline.$element, this.addTabButton.$element );

	// Container for tab panels
	this.tabContainer = new OO.ui.StackLayout( {
		continuous: false,
		expanded: false,
		classes: [ 've-ui-mwTabberDialog-tabContainer' ]
	} );

	this.$body
		.addClass( 've-ui-mwTabberDialog-content' )
		.append( $outlinePane, this.tabContainer.$element );
};

/**
 * @inheritdoc
 */
ve.ui.MWTabberBaseDialog.prototype.getBodyHeight = function () {
	return 480;
};

/**
 * Create the fields of a tab, other than its label.
 *
 * @abstract
 * @param {Object} tabPanel Tab panel, to add the inputs to
 * @param {Object} tab
 * @return {OO.ui.Element[]}
 */
ve.ui.MWTabberBaseDialog.prototype.createTabFields = function ( /* tabPanel, tab */ ) {
	throw new Error( 'createTabFields must be implemented by subclass' );
};

/**
 * @abstract
 * @param {string} wikitext
 * @return {Object[]} Tabs
 */
ve.ui.MWTabberBaseDialog.prototype.parseTabsFromWikitext = function ( /* wikitext */ ) {
	throw new Error( 'parseTabsFromWikitext must be implemented by subclass' );
};

/**
 * @abstract
 * @param {Object[]} tabs
 * @return {string} Wikitext
 */
ve.ui.MWTabberBaseDialog.prototype.convertTabsToWikitext = function ( /* tabs */ ) {
	throw new Error( 'convertTabsToWikitext must be implemented by subclass' );
};

/**
 * @abstract
 * @param {Object.<string,number[]>} invalid What validateAllTabs() found
 * @return {string} Message that tells which tabs to fix
 */
ve.ui.MWTabberBaseDialog.prototype.getValidationErrorMessage = function ( /* invalid */ ) {
	throw new Error( 'getValidationErrorMessage must be implemented by subclass' );
};

/**
 * @return {Object} A new tab
 */
ve.ui.MWTabberBaseDialog.prototype.getEmptyTab = function () {
	return { label: '', level: 0 };
};

/**
 * Get a tab as it is in the dialog now.
 *
 * @param {Object} tabPanel
 * @return {Object} Copy of the tab
 */
ve.ui.MWTabberBaseDialog.prototype.getTab = function ( tabPanel ) {
	const tab = Object.assign( ve.copy( tabPanel.tab ), { level: tabPanel.level } );
	Object.entries( tabPanel.inputs ).forEach( ( [ name, input ] ) => {
		tab[ name ] = input.getValue();
	} );
	return tab;
};

/**
 * @protected
 * @param {string} value
 * @param {Object} tabPanel
 * @return {boolean}
 */
ve.ui.MWTabberBaseDialog.prototype.isValidLabel = function ( value /* , tabPanel */ ) {
	return !!value.trim();
};

/**
 * Create a new tab panel.
 *
 * @param {Object} tab
 * @return {Object} The created tab panel object
 */
ve.ui.MWTabberBaseDialog.prototype.createTabPanel = function ( tab ) {
	const { level } = tab;
	// The level changes when the tab is moved
	const tabPanel = { tab, level, inputs: {} };

	tabPanel.tabOption = new ve.ui.MWTabberOutlineOptionWidget( { data: tabPanel, level } );

	tabPanel.inputs.label = new OO.ui.TextInputWidget( {
		value: tab.label,
		required: true,
		validate: ( value ) => this.isValidLabel( value, tabPanel ),
		placeholder: OO.ui.deferMsg( 'tabberneue-visualeditor-mwtabberdialog-label-placeholder' )
	} );
	// Show the new label in the list
	tabPanel.inputs.label.connect( this, { change: 'updateTabs' } );

	const actionButtons = this.createTabActionButtons( tabPanel );

	const fields = [
		new OO.ui.FieldLayout( tabPanel.inputs.label, {
			label: OO.ui.deferMsg( 'tabberneue-visualeditor-mwtabberdialog-label' ),
			align: 'top'
		} ),
		...this.createTabFields( tabPanel, tab )
	];

	tabPanel.defaultCheckbox = new OO.ui.CheckboxInputWidget();
	tabPanel.defaultCheckbox.connect( this, {
		change: [ 'onDefaultTabChange', tabPanel ]
	} );
	tabPanel.defaultField = new OO.ui.FieldLayout( tabPanel.defaultCheckbox, {
		label: OO.ui.deferMsg( 'tabberneue-visualeditor-default-tab' ),
		align: 'inline'
	} );
	fields.push( tabPanel.defaultField );

	tabPanel.panel = new OO.ui.PanelLayout( {
		expanded: false,
		padded: false,
		framed: false,
		classes: [ 've-ui-mwTabberDialog-tabPanel' ]
	} );

	// Header with action buttons
	tabPanel.$title = $( '<span>' )
		.addClass( 've-ui-mwTabberDialog-tabPanel-title' );

	const $header = $( '<div>' )
		.addClass( 've-ui-mwTabberDialog-tabPanel-header' )
		.append(
			tabPanel.$title,
			$( '<div>' )
				.addClass( 've-ui-mwTabberDialog-tabPanel-actions' )
				.append( actionButtons.map( ( button ) => button.$element ) )
		);

	tabPanel.panel.$element.append( $header, ...fields.map( ( f ) => f.$element ) );

	if ( this.constructor.static.maxLevel > 0 ) {
		tabPanel.addSubtabButton = new OO.ui.ButtonWidget( {
			icon: 'add',
			label: OO.ui.deferMsg( 'tabberneue-visualeditor-add-subtab' ),
			classes: [ 've-ui-mwTabberDialog-addSubtab' ]
		} );
		tabPanel.addSubtabButton.connect( this, {
			click: [ 'onAddSubtabClick', tabPanel ]
		} );
		tabPanel.panel.$element.append( tabPanel.addSubtabButton.$element );
	}

	return tabPanel;
};

/**
 * Create action buttons for tab panel.
 *
 * @param {Object} tabPanel Tab panel object
 * @return {OO.ui.ButtonWidget[]}
 */
ve.ui.MWTabberBaseDialog.prototype.createTabActionButtons = function ( tabPanel ) {
	const makeButton = ( icon, message, handler, flags = [] ) => {
		const button = new OO.ui.ButtonWidget( {
			label: OO.ui.deferMsg( message ),
			invisibleLabel: true,
			icon,
			title: OO.ui.deferMsg( message ),
			framed: false,
			flags
		} );
		button.connect( this, { click: handler } );
		return button;
	};

	// One button for each of the moves of ve.ui.MWTabberTree.getMoves
	tabPanel.moveButtons = {
		up: makeButton( 'collapse', 'tabberneue-visualeditor-move-up', [ 'onMoveClick', tabPanel, 'up' ] ),
		down: makeButton( 'expand', 'tabberneue-visualeditor-move-down', [ 'onMoveClick', tabPanel, 'down' ] )
	};
	if ( this.constructor.static.maxLevel > 0 ) {
		tabPanel.moveButtons.outdent = makeButton(
			'outdent', 'tabberneue-visualeditor-outdent', [ 'onMoveClick', tabPanel, 'outdent' ]
		);
		tabPanel.moveButtons.indent = makeButton(
			'indent', 'tabberneue-visualeditor-indent', [ 'onMoveClick', tabPanel, 'indent' ]
		);
	}

	tabPanel.removeButton = makeButton(
		'trash', 'tabberneue-visualeditor-mwtabberdialog-removetab', [ 'onRemoveTabClick', tabPanel ], [ 'destructive' ]
	);
	return [
		...Object.values( tabPanel.moveButtons ),
		makeButton( 'copy', 'tabberneue-visualeditor-mwtabberdialog-duplicate', [ 'onDuplicateClick', tabPanel ] ),
		tabPanel.removeButton
	];
};

/**
 * Handle tab select from the list.
 *
 * @param {ve.ui.MWTabberOutlineOptionWidget|null} item Selected item
 */
ve.ui.MWTabberBaseDialog.prototype.onTabSelect = function ( item ) {
	if ( item ) {
		this.tabContainer.setItem( item.getData().panel );
	}
};

/**
 * Show a tab, and select it in the list.
 *
 * @param {Object} tabPanel
 */
ve.ui.MWTabberBaseDialog.prototype.selectTab = function ( tabPanel ) {
	this.outline.selectItem( tabPanel.tabOption );
	this.tabContainer.setItem( tabPanel.panel );
	this.outline.scrollItemIntoView( tabPanel.tabOption );
};

/**
 * Move the focus to the label of the selected tab, like OO.ui.BookletLayout
 * does. Not on mobile, where that would open the on-screen keyboard.
 */
ve.ui.MWTabberBaseDialog.prototype.focusSelectedTab = function () {
	const item = this.outline.findSelectedItem();

	if ( item && !OO.ui.isMobile() ) {
		item.getData().inputs.label.focus();
	}
};

/**
 * Get what a tab is called in the list and in messages.
 *
 * @param {number} index
 * @return {string}
 */
ve.ui.MWTabberBaseDialog.prototype.getTabName = function ( index ) {
	return this.tabPanels[ index ].inputs.label.getValue().trim() ||
		OO.ui.msg( 'tabberneue-visualeditor-mwtabberdialog-tab', index + 1 );
};

/**
 * @param {number[]} indexes
 * @return {string} Names of the tabs, for a message
 */
ve.ui.MWTabberBaseDialog.prototype.getTabNames = function ( indexes ) {
	return indexes.map( ( index ) => this.getTabName( index ) ).join( ', ' );
};

/**
 * Handle a change of a tab's default checkbox. At most one tab is the default.
 *
 * @param {Object} tabPanel The tab panel whose checkbox changed
 * @param {boolean} selected
 */
ve.ui.MWTabberBaseDialog.prototype.onDefaultTabChange = function ( tabPanel, selected ) {
	if ( selected ) {
		this.tabPanels.forEach( ( other ) => {
			if ( other !== tabPanel ) {
				other.defaultCheckbox.setSelected( false );
			}
		} );
	}
};

/**
 * Select the tab that the `default` attribute points to, if there is one. Tabs
 * without a label are not counted, because the parser leaves them out, and
 * neither are subtabs.
 *
 * @param {Object} attrs Attributes of the tag
 */
ve.ui.MWTabberBaseDialog.prototype.loadDefaultTab = function ( attrs ) {
	const value = ( attrs.default || '' ).trim();
	const tabPanel = /^\d+$/.test( value ) ?
		this.tabPanels.filter( ( panel ) => !panel.level && panel.inputs.label.getValue().trim() )[ value - 1 ] :
		null;

	this.hadDefaultTab = !!tabPanel;
	if ( tabPanel ) {
		tabPanel.defaultCheckbox.setSelected( true );
	}
};

/**
 * Write the default tab's current position to the `default` attribute. A value
 * that does not point to a tab, such as a template parameter, is kept unless
 * the user picks a tab.
 *
 * @param {Object} attrs Attributes of the tag, changed in place
 */
ve.ui.MWTabberBaseDialog.prototype.saveDefaultTab = function ( attrs ) {
	const index = this.tabPanels.filter( ( panel ) => !panel.level )
		.findIndex( ( panel ) => panel.defaultCheckbox.isSelected() );
	if ( index !== -1 ) {
		attrs.default = String( index + 1 );
	} else if ( this.hadDefaultTab ) {
		delete attrs.default;
	}
};

/**
 * Handle a click on one of the buttons that move a tab.
 *
 * @param {Object} tabPanel The tab panel to move
 * @param {string} direction One of the moves of ve.ui.MWTabberTree.getMoves
 */
ve.ui.MWTabberBaseDialog.prototype.onMoveClick = function ( tabPanel, direction ) {
	const index = this.tabPanels.indexOf( tabPanel );
	const move = ve.ui.MWTabberTree.getMoves(
		this.tabPanels, index, this.constructor.static.maxLevel
	)[ direction ];

	if ( move ) {
		this.moveTab( index, move.to, move.level );
	}
};

/**
 * Move a tab and its subtabs.
 *
 * @param {number} from Index of the tab
 * @param {number} to Index to insert it before
 * @param {number} level New level of the tab
 */
ve.ui.MWTabberBaseDialog.prototype.moveTab = function ( from, to, level ) {
	const tabPanel = this.tabPanels[ from ];
	ve.ui.MWTabberTree.move( this.tabPanels, from, to, level );
	this.rebuildOutline();
	this.selectTab( tabPanel );
};

/**
 * Handle Duplicate button click. The copy gets copies of the subtabs too.
 *
 * @param {Object} tabPanel The tab panel to duplicate
 */
ve.ui.MWTabberBaseDialog.prototype.onDuplicateClick = function ( tabPanel ) {
	const index = this.tabPanels.indexOf( tabPanel );
	const end = ve.ui.MWTabberTree.getEnd( this.tabPanels, index );
	const copies = this.tabPanels.slice( index, end ).map( ( original ) => {
		const tab = this.getTab( original );
		if ( tab.label && original === tabPanel ) {
			tab.label = OO.ui.msg( 'tabberneue-visualeditor-copy-suffix', tab.label );
		}
		return this.createTabPanel( tab );
	} );

	this.insertTabs( copies, end );
};

/**
 * Add new tabs to the dialog and go to the first one's label.
 *
 * @param {Object[]} tabPanels
 * @param {number} index
 */
ve.ui.MWTabberBaseDialog.prototype.insertTabs = function ( tabPanels, index ) {
	this.tabPanels.splice( index, 0, ...tabPanels );
	this.addPanels( tabPanels );
	this.rebuildOutline();
	this.selectTab( tabPanels[ 0 ] );
	tabPanels[ 0 ].inputs.label.focus();
};

/**
 * Add the panels of new tabs. Their order does not matter, because only one is
 * shown at a time.
 *
 * @param {Object[]} tabPanels
 */
ve.ui.MWTabberBaseDialog.prototype.addPanels = function ( tabPanels ) {
	this.tabContainer.addItems( tabPanels.map( ( { panel } ) => panel ) );
};

/**
 * Put the tabs in the list in their current order.
 */
ve.ui.MWTabberBaseDialog.prototype.rebuildOutline = function () {
	this.outline.clearItems();
	this.outline.addItems( this.tabPanels.map( ( tabPanel ) => tabPanel.tabOption ) );
	this.updateTabs();
};

/**
 * Update everything that depends on the label, place and level of the tabs.
 */
ve.ui.MWTabberBaseDialog.prototype.updateTabs = function () {
	const maxLevel = this.constructor.static.maxLevel;

	this.tabPanels.forEach( ( tabPanel, index ) => {
		const name = this.getTabName( index );
		tabPanel.$title.text( name );
		tabPanel.tabOption.setLabel( name );
		tabPanel.tabOption.setLevel( tabPanel.level );

		const moves = ve.ui.MWTabberTree.getMoves( this.tabPanels, index, maxLevel );
		Object.keys( tabPanel.moveButtons ).forEach( ( direction ) => {
			tabPanel.moveButtons[ direction ].setDisabled( !moves[ direction ] );
		} );
		// A tabber needs at least one tab
		tabPanel.removeButton.setDisabled(
			ve.ui.MWTabberTree.getEnd( this.tabPanels, index ) - index === this.tabPanels.length
		);
		if ( tabPanel.addSubtabButton ) {
			tabPanel.addSubtabButton.setDisabled( tabPanel.level >= maxLevel );
		}

		// The markup for subtabs has no place for attributes
		tabPanel.defaultField.toggle( tabPanel.level === 0 );
		if ( tabPanel.level > 0 ) {
			tabPanel.defaultCheckbox.setSelected( false );
		}
	} );
};

/**
 * Handle Add Tab button click
 */
ve.ui.MWTabberBaseDialog.prototype.onAddTabClick = function () {
	this.insertTabs( [ this.createTabPanel( this.getEmptyTab() ) ], this.tabPanels.length );
};

/**
 * Handle Add subtab button click.
 *
 * @param {Object} tabPanel The tab panel to add a subtab to
 */
ve.ui.MWTabberBaseDialog.prototype.onAddSubtabClick = function ( tabPanel ) {
	const tab = Object.assign( this.getEmptyTab(), { level: tabPanel.level + 1 } );
	this.insertTabs(
		[ this.createTabPanel( tab ) ],
		ve.ui.MWTabberTree.getEnd( this.tabPanels, this.tabPanels.indexOf( tabPanel ) )
	);
};

/**
 * Handle Remove Tab button click. Its subtabs are removed too.
 *
 * @param {Object} tabPanel The tab panel to remove
 */
ve.ui.MWTabberBaseDialog.prototype.onRemoveTabClick = function ( tabPanel ) {
	const index = this.tabPanels.indexOf( tabPanel );
	const count = ve.ui.MWTabberTree.getEnd( this.tabPanels, index ) - index;

	const removed = this.tabPanels.splice( index, count );
	this.tabContainer.removeItems( removed.map( ( { panel } ) => panel ) );
	this.rebuildOutline();
	// Select the previous tab or the first tab
	this.selectTab( this.tabPanels[ Math.max( 0, index - 1 ) ] );
	this.focusSelectedTab();
};

/**
 * Get the tabs of the selected node.
 *
 * @return {Object[]}
 */
ve.ui.MWTabberBaseDialog.prototype.getTabs = function () {
	const mwData = this.selectedNode && this.selectedNode.getAttribute( 'mw' );
	return this.parseTabsFromWikitext( mwData && mwData.body && mwData.body.extsrc || '' );
};

/**
 * Write the tabs to the selected node, or insert a new one.
 */
ve.ui.MWTabberBaseDialog.prototype.saveTabs = function () {
	const extsrc = this.convertTabsToWikitext( this.tabPanels.map( ( tabPanel ) => this.getTab( tabPanel ) ) );

	if ( this.selectedNode ) {
		const mwData = ve.copy( this.selectedNode.getAttribute( 'mw' ) );
		mwData.body.extsrc = extsrc;
		mwData.attrs = mwData.attrs || {};
		this.saveDefaultTab( mwData.attrs );
		const surface = this.getFragment().getSurface();
		surface.change( ve.dm.TransactionBuilder.static.newFromAttributeChanges(
			surface.getDocument(), this.selectedNode.getOuterRange().start, { mw: mwData }
		) );
	} else {
		const element = this.getNewElement();
		element.attributes.mw.body.extsrc = extsrc;
		this.saveDefaultTab( element.attributes.mw.attrs );
		this.fragment.insertContent( [ element, { type: '/' + element.type } ] );
	}
};

/**
 * Check the inputs of all tabs, and mark those that are not valid.
 *
 * @return {jQuery.Promise} Resolves to the indexes of the tabs that are not valid,
 *  for each of the validated inputs
 */
ve.ui.MWTabberBaseDialog.prototype.validateAllTabs = function () {
	const invalid = {};
	const checks = [];

	this.constructor.static.validatedInputs.forEach( ( name ) => {
		invalid[ name ] = [];
		this.tabPanels.forEach( ( tabPanel, index ) => {
			const input = tabPanel.inputs[ name ];
			checks.push( input.getValidity().then(
				() => {
					input.setValidityFlag( true );
				},
				() => {
					input.setValidityFlag( false );
					invalid[ name ].push( index );
				}
			) );
		} );
	} );

	return $.when( ...checks ).then( () => invalid );
};

/**
 * Get setup process.
 *
 * @param {Object} data Dialog data
 * @return {OO.ui.Process}
 */
ve.ui.MWTabberBaseDialog.prototype.getSetupProcess = function ( data ) {
	return ve.ui.MWTabberBaseDialog.super.prototype.getSetupProcess.call( this, data )
		.next( () => {
			const mwData = this.selectedNode && this.selectedNode.getAttribute( 'mw' );
			const attrs = mwData && mwData.attrs || {};
			const tabs = this.getTabs();

			if ( tabs.length === 0 ) {
				tabs.push( this.getEmptyTab() );
			}

			this.tabPanels = tabs.map( ( tab ) => this.createTabPanel( tab ) );
			this.loadDefaultTab( attrs );
			this.addPanels( this.tabPanels );
			this.rebuildOutline();
			this.selectTab( this.tabPanels[ 0 ] );
		} );
};

/**
 * Get teardown process.
 *
 * @param {Object} data Dialog data
 * @return {OO.ui.Process}
 */
ve.ui.MWTabberBaseDialog.prototype.getTeardownProcess = function ( data ) {
	return ve.ui.MWTabberBaseDialog.super.prototype.getTeardownProcess.call( this, data )
		.first( () => {
			this.outline.endDrag();
			this.outline.clearItems();
			this.tabContainer.clearItems();
			this.tabPanels = [];
		} );
};

/**
 * Get action process for the dialog.
 *
 * @param {string} action Action name
 * @return {OO.ui.Process}
 */
ve.ui.MWTabberBaseDialog.prototype.getActionProcess = function ( action ) {
	if ( action === 'save' ) {
		return new OO.ui.Process( () => this.validateAllTabs()
			.then( ( invalid ) => {
				const input = this.constructor.static.validatedInputs
					.find( ( name ) => invalid[ name ].length );
				if ( input ) {
					// Reject the action with a recoverable error so the dialog
					// surfaces the validation message in its own error area
					// (with working Dismiss/Try again buttons). Opening a
					// separate OO.ui.alert here instead caused a contentless
					// "Something went wrong" overlay with unresponsive buttons
					// because the alert modal stole focus from the dialog (#314).
					const tabPanel = this.tabPanels[ invalid[ input ][ 0 ] ];
					this.selectTab( tabPanel );
					tabPanel.inputs[ input ].focus();
					return $.Deferred().reject( [
						new OO.ui.Error(
							this.getValidationErrorMessage( invalid ),
							{ recoverable: true }
						)
					] ).promise();
				}

				this.saveTabs();
				this.close( { action: 'save' } );
			} )
		);
	} else if ( action === 'cancel' ) {
		return new OO.ui.Process( () => {
			this.close( { action: 'cancel' } );
		} );
	}

	return ve.ui.MWTabberBaseDialog.super.prototype.getActionProcess.call( this, action );
};

/**
 * @inheritdoc
 *
 * Hide the "Try again" button when surfacing a validation error. The error
 * occupies the dialog body, covering the form, so retrying without first
 * dismissing it and editing the offending fields just reproduces the same
 * error — the button is redundant, leaving only "Dismiss" (#314 follow-up).
 * The error is kept recoverable so the primary action stays enabled and the
 * user can re-apply after fixing the fields.
 */
ve.ui.MWTabberBaseDialog.prototype.showErrors = function ( errors ) {
	ve.ui.MWTabberBaseDialog.super.prototype.showErrors.call( this, errors );
	this.retryButton.toggle( false );
};
