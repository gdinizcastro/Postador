<?php
/**
 * Plugin Name:       Postador: publicar nas redes sociais
 * Plugin URI:        https://postador.site/documentacao#wordpress
 * Description:       Envie os posts do seu site para Facebook, Instagram, Threads, TikTok, Pinterest e Bluesky pelo Postador.site, na hora ou com data marcada.
 * Version:           1.0.0
 * Requires at least: 6.2
 * Requires PHP:      7.4
 * Author:            Postador.site
 * Author URI:        https://postador.site
 * License:           GPL-2.0-or-later
 * License URI:       https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain:       postador
 * Update URI:        https://postador.site/downloads/postador-wordpress.json
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

define( 'POSTADOR_VERSION', '1.0.0' );
define( 'POSTADOR_FILE', __FILE__ );
define( 'POSTADOR_DIR', plugin_dir_path( __FILE__ ) );

// Endereço do Postador. Só muda em testes (defina antes, no wp-config.php).
if ( ! defined( 'POSTADOR_SITE' ) ) {
	define( 'POSTADOR_SITE', 'https://postador.site' );
}

require_once POSTADOR_DIR . 'includes/api.php';
require_once POSTADOR_DIR . 'includes/content.php';
require_once POSTADOR_DIR . 'includes/sender.php';

if ( is_admin() ) {
	require_once POSTADOR_DIR . 'includes/box.php';
	require_once POSTADOR_DIR . 'includes/settings.php';
}

// Atualizações vindas do Postador.site. A versão do diretório do WordPress.org não leva este arquivo.
if ( is_readable( POSTADOR_DIR . 'includes/updater.php' ) ) {
	require_once POSTADOR_DIR . 'includes/updater.php';
}

register_deactivation_hook(
	__FILE__,
	static function () {
		wp_unschedule_hook( 'postador_send' );
	}
);
