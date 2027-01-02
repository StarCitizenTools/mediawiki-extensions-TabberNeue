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
 * The tabber that the selection is in counts too, because a tabber cannot be
 * inserted into another one.
 *
 * @inheritdoc
 */
ve.ui.MWTabberTabsDialog.prototype.getSelectedNode = function () {
	const selected = ve.ui.MWTabberTabsDialog.super.prototype.getSelectedNode.call( this );
	const tabber = selected || ve.ui.MWTabberTabsDialog.static.findTabber( this.getFragment() );
	return tabber && tabber.getMainTabber();
};

/**
 * @param {ve.dm.SurfaceFragment} fragment
 * @return {ve.dm.MWTabberEditableNode|null} The innermost tabber around a fragment
 */
ve.ui.MWTabberTabsDialog.static.findTabber = function ( fragment ) {
	const range = fragment.getSelection().getCoveringRange();
	return range && fragment.getDocument().getBranchNodeFromOffset( range.start )
		.findParent( ve.dm.MWTabberEditableNode );
};

/**
 * @inheritdoc
 */
ve.ui.MWTabberTabsDialog.prototype.createTabFields = function ( tabPanel, tab ) {
	tabPanel.tab = tab || this.getEmptyTabData();

	const [ labelField ] = ve.ui.MWTabberTabsDialog.super.prototype.createTabFields.call( this, tabPanel );
	return [ labelField, new OO.ui.LabelWidget( {
		label: OO.ui.deferMsg( 'tabberneue-visualeditor-content-on-page' ),
		classes: [ 've-ui-mwTabberDialog-help' ]
	} ) ];
};

/**
 * @inheritdoc
 */
ve.ui.MWTabberTabsDialog.prototype.getEmptyTabData = function () {
	return { element: { type: 'mwTabberTab', attributes: { label: '' } }, content: [] };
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
 * @param {Object} attrs Attributes of the tag
 * @return {Object[]} For ve.dm.MWTabberEditableNode.static.getDataFromTabs()
 */
ve.ui.MWTabberTabsDialog.prototype.getChangedTabs = function ( attrs ) {
	let position = 0;

	return this.tabPanels.map( ( { tab, level, labelInput } ) => {
		const element = ve.copy( tab.element );
		const label = labelInput.getValue().trim();
		if ( label !== element.attributes.label ) {
			element.attributes.label = label;
			element.attributes.labelHtml = null;
		}
		element.attributes.isDefault = level === 0 && String( ++position ) === attrs.default;
		return Object.assign( {}, tab, { level, element } );
	} );
};

/**
 * @inheritdoc
 */
ve.ui.MWTabberTabsDialog.prototype.saveTabs = function () {
	const { getDataFromTabs, name } = ve.dm.MWTabberEditableNode.static;
	const surface = this.getFragment().getSurface();
	const doc = surface.getDocument();
	const item = this.outline.findSelectedItem();
	const openTab = this.tabPanels.indexOf( item && item.getData() );
	let start;

	if ( this.selectedNode ) {
		const range = this.selectedNode.getOuterRange();
		const data = doc.getData( range );
		// Subtabs that were pasted outside of a tab are a tabber now
		const element = this.selectedNode.getType() === name ?
			ve.copy( data[ 0 ] ) :
			{ type: name, attributes: { mw: this.getNewNodeData() } };
		element.attributes.mw.attrs = element.attributes.mw.attrs || {};
		this.saveDefaultTab( element.attributes.mw.attrs );
		const newData = [
			element,
			...getDataFromTabs.call(
				ve.dm.MWTabberEditableNode.static, this.getChangedTabs( element.attributes.mw.attrs )
			),
			{ type: '/' + name }
		];
		if ( ve.compare( data, newData ) ) {
			return;
		}
		const builder = new ve.dm.TransactionBuilder();
		builder.pushRetain( range.start );
		builder.pushReplacement( doc, range.start, range.getLength(), newData );
		builder.pushRetain( doc.data.getLength() - range.end );
		surface.change( builder.getTransaction() );
		start = range.start;
	} else {
		const mw = this.getNewNodeData();
		this.saveDefaultTab( mw.attrs );
		const fragment = this.getFragment().collapseToEnd();
		start = fragment.getSelection().getCoveringRange().start;
		fragment.insertContent( [
			{ type: name, attributes: { mw } },
			...getDataFromTabs.call( ve.dm.MWTabberEditableNode.static, this.getChangedTabs( mw.attrs ) ),
			{ type: '/' + name }
		] );
		// Inserting can close a paragraph first
		while ( start < doc.data.getLength() && doc.data.getType( start ) !== name ) {
			start++;
		}
	}

	this.selectTabContent( start, openTab );
};

/**
 * Put the cursor in the tab that was selected in the dialog.
 *
 * @param {number} start Offset of the tabber
 * @param {number} index
 */
ve.ui.MWTabberTabsDialog.prototype.selectTabContent = function ( start, index ) {
	const surface = this.getFragment().getSurface();
	const { data } = surface.getDocument();
	let offset = start;

	for ( let count = -1; offset < data.getLength(); offset++ ) {
		if ( data.getType( offset ) === 'mwTabberTab' && data.isOpenElementData( offset ) && ++count === index ) {
			break;
		}
	}
	const cursor = data.getNearestContentOffset( offset, 1 );
	if ( cursor !== -1 ) {
		// Selected when the dialog closes
		this.fragment = surface.getLinearFragment( new ve.Range( cursor ) );
	}
};

/**
 * @inheritdoc
 */
ve.ui.MWTabberTabsDialog.prototype.getNewNodeData = function () {
	return { name: 'tabber', attrs: {}, body: {} };
};

/* Registration */

ve.ui.windowFactory.register( ve.ui.MWTabberTabsDialog );
