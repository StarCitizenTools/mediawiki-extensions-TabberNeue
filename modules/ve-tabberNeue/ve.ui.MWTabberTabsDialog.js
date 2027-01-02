/**
 * VisualEditor UserInterface MWTabberTabsDialog class.
 *
 * Inserts a tabber, or changes the tabs of one whose content is edited on the
 * page. Content stays what it is in the document, and only moves with its tab.
 *
 * @class
 * @extends ve.ui.MWTabberDialog
 *
 * @constructor
 * @param {Object} [config] Configuration options
 */
ve.ui.MWTabberTabsDialog = function VeUiMWTabberTabsDialog() {
	// Parent constructor
	ve.ui.MWTabberTabsDialog.super.apply( this, arguments );
};

/* Inheritance */

OO.inheritClass( ve.ui.MWTabberTabsDialog, ve.ui.MWTabberDialog );

/* Static properties */

ve.ui.MWTabberTabsDialog.static.name = 'mwTabberTabs';

ve.ui.MWTabberTabsDialog.static.modelClasses = [ ve.dm.MWTabberEditableNode ];

/* Methods */

/**
 * @inheritdoc
 */
ve.ui.MWTabberTabsDialog.prototype.createTabFields = function ( tabPanel, tab ) {
	tabPanel.tab = tab || this.getEmptyTabData();

	return [ this.createLabelField( tabPanel ), new OO.ui.LabelWidget( {
		label: OO.ui.deferMsg( 'tabberneue-visualeditor-content-on-page' ),
		classes: [ 've-ui-mwTabberDialog-help' ]
	} ) ];
};

/**
 * A label that is on the page stays as it is there unless it is changed. So it can
 * have what cannot be typed, like an image, or an entity for "=".
 *
 * @inheritdoc
 */
ve.ui.MWTabberTabsDialog.prototype.isValidLabel = function ( value, tabPanel ) {
	const { element, content } = tabPanel.tab;
	return value.trim() === element.attributes.label &&
		!!ve.dm.MWTabberEditableNode.static.getSourceId( element, content ) ||
		ve.ui.MWTabberTabsDialog.super.prototype.isValidLabel.call( this, value, tabPanel );
};

/**
 * @inheritdoc
 */
ve.ui.MWTabberTabsDialog.prototype.getEmptyTabData = function () {
	return { element: ve.dm.nodeFactory.getDataElement( 'mwTabberTab' ), content: [] };
};

/**
 * @inheritdoc
 */
ve.ui.MWTabberTabsDialog.prototype.getTabDataForDuplication = function ( tabPanel ) {
	return ve.copy( tabPanel.tab );
};

/**
 * @inheritdoc
 */
ve.ui.MWTabberTabsDialog.prototype.createTabPanelFromData = function ( tab ) {
	return this.createTabPanel( tab.element.attributes.label, tab, tab.level );
};

/**
 * @inheritdoc
 */
ve.ui.MWTabberTabsDialog.prototype.getTabs = function () {
	return this.selectedNode ?
		ve.dm.MWTabberEditableNode.static.getTabs(
			this.getFragment().getDocument().getData( this.selectedNode.getOuterRange() )
		) :
		[];
};

/**
 * Get the tabs as they are in the dialog now.
 *
 * @return {Object[]} For ve.dm.MWTabberEditableNode.static.getDataFromTabs()
 */
ve.ui.MWTabberTabsDialog.prototype.getChangedTabs = function () {
	return this.tabPanels.map( ( { tab, level, labelInput, defaultCheckbox } ) => {
		const element = ve.copy( tab.element );
		const label = labelInput.getValue().trim();
		if ( label !== element.attributes.label ) {
			element.attributes.label = label;
			element.attributes.labelHtml = null;
		}
		element.attributes.isDefault = defaultCheckbox.isSelected();
		return Object.assign( {}, tab, { level, element } );
	} );
};

/**
 * @inheritdoc
 */
ve.ui.MWTabberTabsDialog.prototype.saveTabs = function () {
	const Tabber = ve.dm.MWTabberEditableNode.static;
	const surface = this.getFragment().getSurface();
	const doc = surface.getDocument();
	const range = this.selectedNode && this.selectedNode.getOuterRange();
	const item = this.outline.findSelectedItem();
	const openTab = this.tabPanels.indexOf( item && item.getData() );

	const element = range ?
		ve.copy( doc.data.getData( range.start ) ) :
		ve.dm.nodeFactory.getDataElement( Tabber.name );
	const { mw } = element.attributes;
	mw.attrs = mw.attrs || {};
	this.saveDefaultTab( mw.attrs );
	const data = [
		element, ...Tabber.getDataFromTabs( this.getChangedTabs() ), { type: '/' + Tabber.name }
	];

	let start;
	if ( !range ) {
		start = this.getFragment().collapseToEnd().insertContent( data )
			.getSelection().getCoveringRange().start;
	} else if ( !ve.compare( doc.getData( range ), data ) ) {
		surface.change( Tabber.newChangeTransaction( doc, range, data ) );
		start = range.start;
	} else {
		return;
	}

	const tabs = doc.getNodesByType( 'mwTabberTab', true ).filter( ( tab ) => tab.getOffset() >= start );
	if ( tabs[ openTab ] ) {
		// Selected when the dialog closes
		this.fragment = surface.getFragment( tabs[ openTab ].getContentSelection() );
	}
};

/* Registration */

ve.ui.windowFactory.register( ve.ui.MWTabberTabsDialog );
