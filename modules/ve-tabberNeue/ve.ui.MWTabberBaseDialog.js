/**
 * VisualEditor UserInterface MWTabberBaseDialog class.
 *
 * Base class for Tabber and TabberTransclude dialogs.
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
		label: this.getAddTabLabel(),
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
 * Get label for add tab button (to be overridden by subclasses).
 *
 * @abstract
 * @return {string} Label message
 */
ve.ui.MWTabberBaseDialog.prototype.getAddTabLabel = function () {
	throw new Error( 'getAddTabLabel must be implemented by subclass' );
};

/**
 * Get default tab label (to be overridden by subclasses).
 *
 * @abstract
 * @param {number} tabNumber Tab number
 * @return {string} Default label
 */
ve.ui.MWTabberBaseDialog.prototype.getDefaultTabLabel = function ( /* tabNumber */ ) {
	throw new Error( 'getDefaultTabLabel must be implemented by subclass' );
};

/**
 * Create field layouts for tab panel (to be implemented by subclasses).
 *
 * @abstract
 * @param {Object} tabPanel Tab panel object
 * @return {Array} Array of field layouts
 */
ve.ui.MWTabberBaseDialog.prototype.createTabFields = function ( /* tabPanel */ ) {
	throw new Error( 'createTabFields must be implemented by subclass' );
};

/**
 * Parse wikitext to extract tabs (to be implemented by subclasses).
 *
 * @abstract
 * @param {string} wikitext Wikitext to parse
 * @return {Array} Array of tab objects
 */
ve.ui.MWTabberBaseDialog.prototype.parseTabsFromWikitext = function ( /* wikitext */ ) {
	throw new Error( 'parseTabsFromWikitext must be implemented by subclass' );
};

/**
 * Convert tabs to wikitext (to be implemented by subclasses).
 *
 * @abstract
 * @return {string} Wikitext representation
 */
ve.ui.MWTabberBaseDialog.prototype.convertTabsToWikitext = function () {
	throw new Error( 'convertTabsToWikitext must be implemented by subclass' );
};

/**
 * Validate all tabs (to be implemented by subclasses).
 *
 * @abstract
 * @return {jQuery.Promise} Promise resolving to validation result
 */
ve.ui.MWTabberBaseDialog.prototype.validateAllTabs = function () {
	throw new Error( 'validateAllTabs must be implemented by subclass' );
};

/**
 * Get label placeholder text (to be overridden by subclasses).
 *
 * @abstract
 * @return {Function} Deferred message function
 */
ve.ui.MWTabberBaseDialog.prototype.getLabelPlaceholder = function () {
	throw new Error( 'getLabelPlaceholder must be implemented by subclass' );
};

/**
 * Get action button configuration (to be overridden by subclasses)
 *
 * @abstract
 * @return {Object} Button configuration with message keys
 */
ve.ui.MWTabberBaseDialog.prototype.getActionButtonConfig = function () {
	throw new Error( 'getActionButtonConfig must be implemented by subclass' );
};

/**
 * Get tab data for duplication (to be implemented by subclasses)
 *
 * @abstract
 * @param {Object} tabPanel Tab panel to duplicate
 * @return {Mixed} Data to pass to createTabPanel
 */
ve.ui.MWTabberBaseDialog.prototype.getTabDataForDuplication = function ( /* tabPanel */ ) {
	throw new Error( 'getTabDataForDuplication must be implemented by subclass' );
};

/**
 * Get empty tab data (to be implemented by subclasses)
 *
 * @abstract
 * @return {Object} Empty tab data
 */
ve.ui.MWTabberBaseDialog.prototype.getEmptyTabData = function () {
	throw new Error( 'getEmptyTabData must be implemented by subclass' );
};

/**
 * Create tab panel from parsed data (to be implemented by subclasses)
 *
 * @abstract
 * @param {Object} data Tab data
 * @return {Object} Tab panel
 */
ve.ui.MWTabberBaseDialog.prototype.createTabPanelFromData = function ( /* data */ ) {
	throw new Error( 'createTabPanelFromData must be implemented by subclass' );
};

/**
 * Get the localised validation error message (to be implemented by subclasses)
 *
 * @abstract
 * @param {Object} result Validation result
 * @return {string} Error message describing which tabs are invalid
 */
ve.ui.MWTabberBaseDialog.prototype.getValidationErrorMessage = function ( /* result */ ) {
	throw new Error( 'getValidationErrorMessage must be implemented by subclass' );
};

/**
 * Select and focus the first tab that failed validation (to be implemented by
 * subclasses)
 *
 * @abstract
 * @param {Object} result Validation result
 */
ve.ui.MWTabberBaseDialog.prototype.focusFirstInvalidTab = function ( /* result */ ) {
	throw new Error( 'focusFirstInvalidTab must be implemented by subclass' );
};

/**
 * Get new node data (to be implemented by subclasses)
 *
 * @abstract
 * @param {string} wikitext Wikitext content
 * @return {Object} Node data
 */
ve.ui.MWTabberBaseDialog.prototype.getNewNodeData = function ( /* wikitext */ ) {
	throw new Error( 'getNewNodeData must be implemented by subclass' );
};

/**
 * Create a new tab panel.
 *
 * @param {string} [label] Initial label value
 * @param {Mixed} [data] Additional data specific to tab type
 * @param {number} [level=0] 0 for a main tab, higher for a subtab
 * @return {Object} The created tab panel object
 */
ve.ui.MWTabberBaseDialog.prototype.createTabPanel = function ( label, data, level = 0 ) {
	const tabPanel = { level };

	tabPanel.tabOption = new ve.ui.MWTabberOutlineOptionWidget( { data: tabPanel, level } );

	// Label input
	tabPanel.labelInput = new OO.ui.TextInputWidget( {
		value: label || '',
		required: true,
		validate: 'non-empty',
		placeholder: this.getLabelPlaceholder()
	} );

	// Show the new label in the list
	tabPanel.labelInput.connect( this, { change: 'updateTabs' } );

	// Create move/duplicate/remove buttons
	const actionButtons = this.createTabActionButtons( tabPanel );

	// Create specific field layouts (implemented by subclasses)
	const fields = this.createTabFields( tabPanel, data );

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
	const buttonConfig = this.getActionButtonConfig();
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
		'trash', buttonConfig.remove, [ 'onRemoveTabClick', tabPanel ], [ 'destructive' ]
	);
	return [
		...Object.values( tabPanel.moveButtons ),
		makeButton( 'copy', buttonConfig.duplicate, [ 'onDuplicateClick', tabPanel ] ),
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
		item.getData().labelInput.focus();
	}
};

/**
 * Get what a tab is called in the list and in messages.
 *
 * @param {number} index
 * @return {string}
 */
ve.ui.MWTabberBaseDialog.prototype.getTabName = function ( index ) {
	return this.tabPanels[ index ].labelInput.getValue().trim() || this.getDefaultTabLabel( index + 1 );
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
		this.tabPanels.filter( ( panel ) => !panel.level && panel.labelInput.getValue().trim() )[ value - 1 ] :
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
		const label = original.labelInput.getValue();
		return this.createTabPanel(
			label && original === tabPanel ?
				OO.ui.msg( 'tabberneue-visualeditor-copy-suffix', label ) :
				label,
			this.getTabDataForDuplication( original ),
			original.level
		);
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
	tabPanels[ 0 ].labelInput.focus();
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
	this.insertTabs( [ this.createTabPanel() ], this.tabPanels.length );
};

/**
 * Handle Add subtab button click.
 *
 * @param {Object} tabPanel The tab panel to add a subtab to
 */
ve.ui.MWTabberBaseDialog.prototype.onAddSubtabClick = function ( tabPanel ) {
	this.insertTabs(
		[ this.createTabPanel( '', undefined, tabPanel.level + 1 ) ],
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
 * @return {Object[]} Data for createTabPanelFromData()
 */
ve.ui.MWTabberBaseDialog.prototype.getTabs = function () {
	const mwData = this.selectedNode && this.selectedNode.getAttribute( 'mw' );
	return this.parseTabsFromWikitext( mwData && mwData.body && mwData.body.extsrc || '' );
};

/**
 * Write the tabs to the selected node, or insert a new one.
 */
ve.ui.MWTabberBaseDialog.prototype.saveTabs = function () {
	const newWikitext = this.convertTabsToWikitext();
	let mwData;

	if ( this.selectedNode ) {
		mwData = ve.copy( this.selectedNode.getAttribute( 'mw' ) );
		mwData.body.extsrc = newWikitext;
		mwData.attrs = mwData.attrs || {};
		this.saveDefaultTab( mwData.attrs );
		const surface = this.getFragment().getSurface();
		surface.change( ve.dm.TransactionBuilder.static.newFromAttributeChanges(
			surface.getDocument(), this.selectedNode.getOuterRange().start, { mw: mwData }
		) );
	} else {
		mwData = this.getNewNodeData( newWikitext );
		this.saveDefaultTab( mwData.attrs );
		this.fragment.insertContent( [
			{
				type: this.constructor.static.modelClasses[ 0 ].static.name,
				attributes: { mw: mwData }
			},
			{ type: '/' + this.constructor.static.modelClasses[ 0 ].static.name }
		] );
	}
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
				tabs.push( this.getEmptyTabData() );
			}

			this.tabPanels = tabs.map( ( tab ) => this.createTabPanelFromData( tab ) );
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
			.then( ( result ) => {
				if ( !result.valid ) {
					// Reject the action with a recoverable error so the dialog
					// surfaces the validation message in its own error area
					// (with working Dismiss/Try again buttons). Opening a
					// separate OO.ui.alert here instead caused a contentless
					// "Something went wrong" overlay with unresponsive buttons
					// because the alert modal stole focus from the dialog (#314).
					this.focusFirstInvalidTab( result );
					return $.Deferred().reject( [
						new OO.ui.Error(
							this.getValidationErrorMessage( result ),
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
