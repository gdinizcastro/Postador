<?php
/**
 * Avisa o WordPress quando há versão nova no Postador.site (cabeçalho "Update URI" do plugin).
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

function postador_latest() {
	$latest = get_site_transient( 'postador_latest' );
	if ( is_array( $latest ) ) {
		return $latest;
	}
	$r      = wp_remote_get( 'https://postador.site/downloads/postador-wordpress.json', array( 'timeout' => 8, 'user-agent' => 'Postador-WordPress/' . POSTADOR_VERSION ) );
	$data   = is_wp_error( $r ) || 200 !== wp_remote_retrieve_response_code( $r ) ? null : json_decode( wp_remote_retrieve_body( $r ), true );
	$latest = is_array( $data ) && ! empty( $data['version'] ) && 0 === strpos( (string) ( $data['package'] ?? '' ), 'https://postador.site/' ) ? $data : array();
	set_site_transient( 'postador_latest', $latest, $latest ? 6 * HOUR_IN_SECONDS : HOUR_IN_SECONDS );
	return $latest;
}

add_filter(
	'update_plugins_postador.site',
	static function ( $update, $plugin, $file ) {
		$latest = plugin_basename( POSTADOR_FILE ) === $file ? postador_latest() : array();
		return $latest ? array_merge( $latest, array( 'slug' => 'postador' ) ) : $update;
	},
	10,
	3
);

// Janela "Ver detalhes" da atualização.
add_filter(
	'plugins_api',
	static function ( $result, $action, $args ) {
		if ( 'plugin_information' !== $action || ! isset( $args->slug ) || 'postador' !== $args->slug ) {
			return $result;
		}
		$latest = postador_latest();
		if ( ! $latest ) {
			return $result;
		}
		return (object) array(
			'name'          => 'Postador.site Social Publisher',
			'slug'          => 'postador',
			'version'       => $latest['version'],
			'author'        => '<a href="https://postador.site">Postador.site</a>',
			'homepage'      => 'https://postador.site/documentacao#wordpress',
			'requires'      => $latest['requires'] ?? '',
			'requires_php'  => $latest['requires_php'] ?? '',
			'tested'        => $latest['tested'] ?? '',
			'download_link' => $latest['package'],
			'sections'      => array( 'changelog' => wp_kses_post( $latest['changelog'] ?? '' ) ),
		);
	},
	10,
	3
);
