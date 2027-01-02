/**
 * VisualEditor UserInterface MWTabberDialog class.
 *
 * @class
 * @extends ve.ui.MWTabberBaseDialog
 *
 * @constructor
 * @param {Object} [config] Configuration options
 */
ve.ui.MWTabberDialog = function VeUiMWTabberDialog() {
	// Parent constructor
	ve.ui.MWTabberDialog.super.apply( this, arguments );
};

/* Inheritance */

OO.inheritClass( ve.ui.MWTabberDialog, ve.ui.MWTabberBaseDialog );

/* Static properties */

ve.ui.MWTabberDialog.static.name = 'mwTabber';

ve.ui.MWTabberDialog.static.dir = 'ltr';

ve.ui.MWTabberDialog.static.title =
	OO.ui.deferMsg( 'tabberneue-visualeditor-mwtabberdialog-title' );

// The second one only when the page is edited as wikitext, see ve.ui.MWTabberCommand
ve.ui.MWTabberDialog.static.modelClasses = [ ve.dm.MWTabberNode, ve.dm.MWTabberEditableNode ];

ve.ui.MWTabberDialog.static.maxLevel = ve.ui.MWTabberTree.MAX_LEVEL;

/**
 * What makes a marker a table row if it follows right after it, the same as
 * NOT_TABLE_ROW in TabSourceMap.php.
 */
ve.ui.MWTabberDialog.static.tableRow = ':?-*:?\\|';

/**
 * What ends a label, a tab or the whole tabber. Labels have no way to escape it.
 */
ve.ui.MWTabberDialog.static.forbiddenInLabel = /=|\|-\||<\/tabber/i;

/* Methods */

/**
 * The tabber that the selection is in counts too, because a tabber cannot be
 * inserted into another one. When the page is edited as wikitext, VisualEditor
 * selects what is in the tabber, and not the tabber.
 *
 * @inheritdoc
 */
ve.ui.MWTabberDialog.prototype.getSelectedNode = function () {
	const selected = ve.ui.MWTabberDialog.super.prototype.getSelectedNode.call( this );
	if ( selected instanceof ve.dm.MWTabberNode ) {
		return selected;
	}
	const range = this.getFragment().getSelection().getCoveringRange();
	const tabber = selected || range && this.getFragment().getDocument()
		.getBranchNodeFromOffset( range.start ).findParent( ve.dm.MWTabberEditableNode );
	return tabber && tabber.getMainTabber();
};

/**
 * @inheritdoc
 */
ve.ui.MWTabberDialog.prototype.getAddTabLabel = function () {
	return OO.ui.deferMsg( 'tabberneue-visualeditor-mwtabberdialog-addtab' );
};

/**
 * @inheritdoc
 */
ve.ui.MWTabberDialog.prototype.getDefaultTabLabel = function ( tabNumber ) {
	return OO.ui.msg( 'tabberneue-visualeditor-mwtabberdialog-tab', tabNumber );
};

/**
 * @inheritdoc
 */
ve.ui.MWTabberDialog.prototype.getLabelPlaceholder = function () {
	return OO.ui.deferMsg( 'tabberneue-visualeditor-mwtabberdialog-label-placeholder' );
};

/**
 * @inheritdoc
 */
ve.ui.MWTabberDialog.prototype.getActionButtonConfig = function () {
	return {
		duplicate: 'tabberneue-visualeditor-mwtabberdialog-duplicate',
		remove: 'tabberneue-visualeditor-mwtabberdialog-removetab'
	};
};

/**
 * @protected
 * @param {string} value
 * @return {boolean}
 */
ve.ui.MWTabberDialog.prototype.isValidLabel = function ( value ) {
	return !!value.trim() && !this.constructor.static.forbiddenInLabel.test( value );
};

/**
 * @protected
 * @param {OO.ui.PanelLayout} tabPanel
 * @return {OO.ui.FieldLayout}
 */
ve.ui.MWTabberDialog.prototype.createLabelField = function ( tabPanel ) {
	tabPanel.labelInput.setValidation( ( value ) => this.isValidLabel( value, tabPanel ) );

	return new OO.ui.FieldLayout( tabPanel.labelInput, {
		label: OO.ui.deferMsg( 'tabberneue-visualeditor-mwtabberdialog-label' ),
		align: 'top'
	} );
};

/**
 * @inheritdoc
 */
ve.ui.MWTabberDialog.prototype.createTabFields = function ( tabPanel, content ) {
	// Content input
	tabPanel.contentInput = new OO.ui.MultilineTextInputWidget( {
		value: content || '',
		rows: 5,
		autosize: true,
		maxRows: 15,
		placeholder: OO.ui.deferMsg( 'tabberneue-visualeditor-mwtabberdialog-content-placeholder' )
	} );

	const contentField = new OO.ui.FieldLayout( tabPanel.contentInput, {
		label: OO.ui.deferMsg( 'tabberneue-visualeditor-mwtabberdialog-content' ),
		align: 'top'
	} );

	return [ this.createLabelField( tabPanel ), contentField ];
};

/**
 * @inheritdoc
 */
ve.ui.MWTabberDialog.prototype.parseTabsFromWikitext = function ( wikitext ) {
	return wikitext ? this.parseTabParts( wikitext.split( '|-|' ), 0 ) : [];
};

/**
 * Parse the tabs of one level, each followed by its subtabs. This has to find
 * the same subtabs as TabSourceMap::split() in PHP.
 *
 * @param {string[]} parts Wikitext of each tab, without the marker before it
 * @param {number} level
 * @return {Object[]} Tabs with their `label`, `content` and `level`
 */
ve.ui.MWTabberDialog.prototype.parseTabParts = function ( parts, level ) {
	const tabs = [];
	// The same as in PHP: only at the start of a line, and not if it is a table row.
	const subtabMarker = new RegExp( '^\\|-{' + ( level + 2 ) + '}\\|(?!' + this.constructor.static.tableRow + ')', 'm' );

	parts.forEach( ( part ) => {
		const trimmedPart = part.trim();
		if ( !trimmedPart ) {
			return;
		}

		// Find the first = sign to split label and content
		const equalSignIndex = trimmedPart.indexOf( '=' );
		if ( equalSignIndex === -1 ) {
			// Preserve malformed tabs as content-only to avoid data loss
			tabs.push( { label: '', content: trimmedPart, level } );
			return;
		}

		const label = trimmedPart.slice( 0, equalSignIndex ).trim();
		const content = trimmedPart.slice( equalSignIndex + 1 );
		const [ ownContent, ...subtabs ] = level < this.constructor.static.maxLevel ?
			content.split( subtabMarker ) :
			[ content ];

		tabs.push(
			{ label, content: ownContent.trim(), level },
			...this.parseTabParts( subtabs, level + 1 )
		);
	} );

	return tabs;
};

/**
 * @inheritdoc
 */
ve.ui.MWTabberDialog.prototype.convertTabsToWikitext = function () {
	const wikitextParts = [];
	const tableRow = new RegExp( '^' + this.constructor.static.tableRow );

	this.tabPanels.forEach( ( tabPanel ) => {
		const label = tabPanel.labelInput.getValue().trim();
		const content = tabPanel.contentInput.getValue().trim();

		// Keep every labelled tab; content is optional (an empty panel is
		// valid and supported by the parser). Requiring content here silently
		// dropped tabs whose label was filled but content left blank (#315).
		if ( label ) {
			const marker = '|' + '-'.repeat( tabPanel.level + 1 ) + '|';
			// Right after the marker, this start of a label would make it a table row
			const space = tabPanel.level > 0 && tableRow.test( label ) ? ' ' : '';
			wikitextParts.push( marker + space + label + ' =\n' + content );
		}
	} );

	return '\n' + wikitextParts.join( '\n' ) + '\n';
};

/**
 * @inheritdoc
 */
ve.ui.MWTabberDialog.prototype.getTabDataForDuplication = function ( tabPanel ) {
	return tabPanel.contentInput.getValue();
};

/**
 * @inheritdoc
 */
ve.ui.MWTabberDialog.prototype.getEmptyTabData = function () {
	return { label: '', content: '' };
};

/**
 * @inheritdoc
 */
ve.ui.MWTabberDialog.prototype.createTabPanelFromData = function ( data ) {
	return this.createTabPanel( data.label, data.content, data.level );
};

/**
 * @inheritdoc
 */
ve.ui.MWTabberDialog.prototype.validateAllTabs = function () {
	const deferred = $.Deferred();
	const invalidTabs = [];
	const promises = [];

	this.tabPanels.forEach( ( tabPanel, index ) => {
		const promise = tabPanel.labelInput.getValidity().then(
			() => {
				tabPanel.labelInput.setValidityFlag( true );
			},
			() => {
				tabPanel.labelInput.setValidityFlag( false );
				invalidTabs.push( index );
			}
		);
		promises.push( promise );
	} );

	$.when.apply( $, promises ).always( () => {
		deferred.resolve( {
			valid: invalidTabs.length === 0,
			invalidTabs
		} );
	} );

	return deferred.promise();
};

/**
 * @inheritdoc
 */
ve.ui.MWTabberDialog.prototype.getValidationErrorMessage = function ( result ) {
	const isEmpty = ( index ) => !this.tabPanels[ index ].labelInput.getValue().trim();
	const empty = result.invalidTabs.filter( isEmpty );
	const forbidden = result.invalidTabs.filter( ( index ) => !isEmpty( index ) );
	const messages = [];

	if ( empty.length ) {
		messages.push( OO.ui.msg(
			'tabberneue-visualeditor-mwtabberdialog-error-empty-label',
			this.getTabNames( empty )
		) );
	}
	if ( forbidden.length ) {
		messages.push( OO.ui.msg(
			'tabberneue-visualeditor-mwtabberdialog-error-invalid-label',
			this.getTabNames( forbidden )
		) );
	}
	return messages.join( ' ' );
};

/**
 * @inheritdoc
 */
ve.ui.MWTabberDialog.prototype.focusFirstInvalidTab = function ( result ) {
	const firstInvalidIndex = result.invalidTabs[ 0 ];
	if ( this.tabPanels[ firstInvalidIndex ] ) {
		const tabPanel = this.tabPanels[ firstInvalidIndex ];
		this.selectTab( tabPanel );
		tabPanel.labelInput.focus();
	}
};

/**
 * @inheritdoc
 */
ve.ui.MWTabberDialog.prototype.getNewNodeData = function ( wikitext ) {
	return {
		name: 'tabber',
		attrs: {},
		body: {
			extsrc: wikitext
		}
	};
};

/* Registration */

ve.ui.windowFactory.register( ve.ui.MWTabberDialog );
