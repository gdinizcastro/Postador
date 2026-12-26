/* Configurações do Postador: escolha da imagem padrão na biblioteca de mídia. */
( function ( $ ) {
	let frame;
	$( '#postador-image-pick' ).on( 'click', function () {
		if ( ! frame ) {
			frame = window.wp.media( {
				title: window.postadorSettings.title,
				button: { text: window.postadorSettings.button },
				library: { type: 'image' },
				multiple: false,
			} );
			frame.on( 'select', function () {
				const image = frame.state().get( 'selection' ).first().toJSON();
				$( '#postador-image' ).val( image.id );
				$( '#postador-image-preview' ).attr( 'src', ( image.sizes && image.sizes.medium ? image.sizes.medium : image ).url );
				$( '#postador-image-clear' ).prop( 'hidden', false );
			} );
		}
		frame.open();
	} );
	$( '#postador-image-clear' ).on( 'click', function () {
		$( '#postador-image' ).val( 0 );
		$( '#postador-image-preview' ).removeAttr( 'src' );
		$( this ).prop( 'hidden', true );
	} );
} )( window.jQuery );
