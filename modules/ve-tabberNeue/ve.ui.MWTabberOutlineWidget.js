/**
 * A tab in the list of tabs.
 *
 * @class
 * @extends OO.ui.OutlineOptionWidget
 *
 * @constructor
 * @param {Object} [config] Configuration options
 */
ve.ui.MWTabberOutlineOptionWidget = function VeUiMWTabberOutlineOptionWidget( config ) {
	// Parent constructor
	ve.ui.MWTabberOutlineOptionWidget.super.call( this, config );

	this.$element
		.addClass( 've-ui-mwTabberOutlineOptionWidget' )
		.append( new OO.ui.IconWidget( {
			icon: 'draggable',
			classes: [ 've-ui-mwTabberOutlineOptionWidget-handle' ]
		} ).$element );
};

OO.inheritClass( ve.ui.MWTabberOutlineOptionWidget, OO.ui.OutlineOptionWidget );

ve.ui.MWTabberOutlineOptionWidget.static.levels = ve.ui.MWTabberTree.MAX_LEVEL + 1;

/**
 * @inheritdoc
 */
ve.ui.MWTabberOutlineOptionWidget.prototype.setLevel = function ( level ) {
	// Parent method
	ve.ui.MWTabberOutlineOptionWidget.super.prototype.setLevel.call( this, level );

	this.$element[ 0 ].style.setProperty(
		'--ve-ui-mwTabber-indent',
		this.level * ve.ui.MWTabberOutlineWidget.static.levelWidth + 'px'
	);
	return this;
};

/**
 * List of tabs with their subtabs, which can be dragged to another place and level.
 *
 * @class
 * @extends OO.ui.OutlineSelectWidget
 *
 * @constructor
 * @param {Object} [config] Configuration options
 * @param {number} [config.maxLevel=0] Highest level a tab can be dragged to
 */
ve.ui.MWTabberOutlineWidget = function VeUiMWTabberOutlineWidget( config = {} ) {
	// Parent constructor
	ve.ui.MWTabberOutlineWidget.super.call( this, config );

	// Properties
	this.maxLevel = config.maxLevel || 0;
	this.drag = null;
	this.$dropLine = $( '<div>' ).addClass( 've-ui-mwTabberOutlineWidget-dropLine' );

	// Events
	this.onDragKeyDownHandler = this.onDragKeyDown.bind( this );
	this.$element.on( {
		pointerdown: this.onPointerDown.bind( this ),
		pointermove: this.onPointerMove.bind( this ),
		pointerup: this.onPointerUp.bind( this ),
		pointercancel: this.endDrag.bind( this )
	} );

	// Initialization
	this.$element.addClass( 've-ui-mwTabberOutlineWidget' );
};

OO.inheritClass( ve.ui.MWTabberOutlineWidget, OO.ui.OutlineSelectWidget );

/* Events */

/**
 * A tab was dropped in another place or on another level.
 *
 * @event ve.ui.MWTabberOutlineWidget#move
 * @param {number} from Index of the tab
 * @param {number} to Index to insert it before
 * @param {number} level New level of the tab
 */

/* Static Properties */

/**
 * Distance in pixels the pointer has to move before a press becomes a drag.
 */
ve.ui.MWTabberOutlineWidget.static.dragThreshold = 5;

/**
 * Width in pixels of one level.
 */
ve.ui.MWTabberOutlineWidget.static.levelWidth = 16;

/* Methods */

/**
 * Start to follow the pointer. With a finger, only the handle starts a drag,
 * because the rest of the list has to scroll.
 *
 * @param {jQuery.Event} e
 */
ve.ui.MWTabberOutlineWidget.prototype.onPointerDown = function ( e ) {
	const onHandle = !!e.target.closest( '.ve-ui-mwTabberOutlineOptionWidget-handle' );
	const item = this.findTargetItem( e );
	if ( !item || e.button !== 0 || ( e.originalEvent.pointerType === 'touch' && !onHandle ) ) {
		return;
	}
	// The parent class selects the item under the pointer when the mouse button
	// is released, which after a drag can be another one.
	e.preventDefault();
	this.endDrag();
	this.$element[ 0 ].setPointerCapture( e.originalEvent.pointerId );
	this.drag = {
		item,
		from: this.items.indexOf( item ),
		startX: e.clientX,
		startY: e.clientY,
		active: false,
		target: null
	};
};

/**
 * @param {jQuery.Event} e
 */
ve.ui.MWTabberOutlineWidget.prototype.onPointerMove = function ( e ) {
	const drag = this.drag;
	if ( !drag ) {
		return;
	}
	if ( !drag.active ) {
		const distance = Math.hypot( e.clientX - drag.startX, e.clientY - drag.startY );
		if ( distance < this.constructor.static.dragThreshold ) {
			return;
		}
		drag.active = true;
		this.items.slice( drag.from, ve.ui.MWTabberTree.getEnd( this.items, drag.from ) ).forEach( ( item ) => {
			item.$element.addClass( 've-ui-mwTabberOutlineOptionWidget-dragged' );
		} );
		this.$element.addClass( 've-ui-mwTabberOutlineWidget-dragging' ).append( this.$dropLine );
		document.addEventListener( 'keydown', this.onDragKeyDownHandler, true );
	}
	this.scrollNearEdge( e.clientY );
	drag.target = this.findDropTarget( e.clientX, e.clientY );
	this.updateDropLine();
};

/**
 * @param {jQuery.Event} e
 */
ve.ui.MWTabberOutlineWidget.prototype.onPointerUp = function () {
	const drag = this.drag;
	if ( !drag ) {
		return;
	}
	this.endDrag();
	this.chooseItem( drag.item );
	if ( drag.target ) {
		this.emit( 'move', drag.from, drag.target.to, drag.target.level );
	}
};

/**
 * Cancel the drag with Escape, without closing the dialog.
 *
 * @param {KeyboardEvent} e
 */
ve.ui.MWTabberOutlineWidget.prototype.onDragKeyDown = function ( e ) {
	if ( e.key === 'Escape' ) {
		e.preventDefault();
		e.stopPropagation();
		this.endDrag();
	}
};

/**
 * Stop following the pointer and remove what shows the drag.
 */
ve.ui.MWTabberOutlineWidget.prototype.endDrag = function () {
	this.drag = null;
	this.$dropLine.detach();
	this.$element.removeClass( 've-ui-mwTabberOutlineWidget-dragging' );
	this.items.forEach( ( item ) => {
		item.$element.removeClass( 've-ui-mwTabberOutlineOptionWidget-dragged' );
	} );
	document.removeEventListener( 'keydown', this.onDragKeyDownHandler, true );
};

/**
 * Find where the dragged tab would go. The height of the pointer decides the
 * place, and how far it moved to the side decides the level.
 *
 * @param {number} x
 * @param {number} y
 * @return {{to:number,level:number}|null} Null if nothing would change
 */
ve.ui.MWTabberOutlineWidget.prototype.findDropTarget = function ( x, y ) {
	const { from, item, startX } = this.drag;
	const end = ve.ui.MWTabberTree.getEnd( this.items, from );

	let to = this.items.findIndex( ( other ) => {
		const rect = other.$element[ 0 ].getBoundingClientRect();
		return y < rect.top + rect.height / 2;
	} );
	if ( to === -1 ) {
		to = this.items.length;
	}
	if ( to > from && to <= end ) {
		to = from;
	}

	const range = ve.ui.MWTabberTree.getLevelRange( this.items, from, to, this.maxLevel );
	if ( !range ) {
		return null;
	}
	const direction = this.$element.css( 'direction' ) === 'rtl' ? -1 : 1;
	const change = Math.round( ( x - startX ) * direction / this.constructor.static.levelWidth );
	const level = Math.min( range.max, Math.max( range.min, item.level + change ) );
	return to === from && level === item.level ? null : { to, level };
};

/**
 * Show the line where the tab would go.
 */
ve.ui.MWTabberOutlineWidget.prototype.updateDropLine = function () {
	const { target } = this.drag;
	this.$dropLine.toggleClass( 'oo-ui-element-hidden', !target );
	if ( !target ) {
		return;
	}
	const last = target.to === this.items.length;
	const element = this.items[ last ? target.to - 1 : target.to ].$element[ 0 ];
	this.$dropLine.css( 'top', element.offsetTop + ( last ? element.offsetHeight : 0 ) );
	this.$dropLine[ 0 ].style.setProperty(
		'--ve-ui-mwTabber-indent',
		target.level * this.constructor.static.levelWidth + 'px'
	);
};

/**
 * Scroll a long list while the pointer is near its top or bottom.
 *
 * @param {number} y
 */
ve.ui.MWTabberOutlineWidget.prototype.scrollNearEdge = function ( y ) {
	const element = this.$element[ 0 ];
	const rect = element.getBoundingClientRect();
	if ( y < rect.top + 24 ) {
		element.scrollTop -= 8;
	} else if ( y > rect.bottom - 24 ) {
		element.scrollTop += 8;
	}
};
