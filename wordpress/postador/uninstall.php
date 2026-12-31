<?php
// Ao excluir o plugin: apaga a chave, as configurações e os dados de envio dos posts.

if ( ! defined( 'WP_UNINSTALL_PLUGIN' ) ) {
	exit;
}

// A outra cópia do plugin (Postador.site ou WordPress.org) está ativa e usa os mesmos dados.
if ( defined( 'POSTADOR_VERSION' ) ) {
	return;
}

function postador_uninstall_site() {
	delete_option( 'postador_api_key' );
	delete_option( 'postador_settings' );
	delete_option( 'postador_accounts' );
	delete_post_meta_by_key( '_postador' );
	delete_post_meta_by_key( '_postador_job' );
	wp_unschedule_hook( 'postador_send' );
}

if ( is_multisite() ) {
	foreach ( get_sites( array( 'fields' => 'ids', 'number' => 0 ) ) as $postador_site_id ) {
		switch_to_blog( $postador_site_id );
		postador_uninstall_site();
		restore_current_blog();
	}
} else {
	postador_uninstall_site();
}
delete_site_transient( 'postador_latest' );
