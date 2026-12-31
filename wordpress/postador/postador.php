<?php
/**
 * Plugin Name:       Postador.site Social Publisher
 * Plugin URI:        https://postador.site/documentacao#wordpress
 * Description:       Official Postador.site plugin: sends your posts to your social networks and cancels the scheduled send if you unpublish the post.
 * Version:           1.2.0
 * Requires at least: 6.2
 * Requires PHP:      7.4
 * Author:            Postador.site
 * Author URI:        https://postador.site
 * License:           GPL-2.0-or-later
 * License URI:       https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain:       postador-site-social-publisher
 * Domain Path:       /languages
 * Update URI:        https://postador.site/downloads/postador-wordpress.json
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

// O plugin baixado do Postador.site e o do WordPress.org são o mesmo: com os dois ativos, só o primeiro roda.
if ( defined( 'POSTADOR_VERSION' ) ) {
	return;
}

define( 'POSTADOR_VERSION', '1.2.0' );
define( 'POSTADOR_FILE', __FILE__ );
define( 'POSTADOR_DIR', plugin_dir_path( __FILE__ ) );

// Endereço do Postador. Só muda em testes (defina antes, no wp-config.php).
if ( ! defined( 'POSTADOR_SITE' ) ) {
	define( 'POSTADOR_SITE', 'https://postador.site' );
}

require_once POSTADOR_DIR . 'includes/api.php';
require_once POSTADOR_DIR . 'includes/content.php';
require_once POSTADOR_DIR . 'includes/sender.php';

// O texto do código é em inglês; a tradução para português vem junto e vale para todos os países de língua portuguesa.
add_action(
	'init',
	static function () {
		if ( 0 === strpos( determine_locale(), 'pt' ) ) {
			load_textdomain( 'postador-site-social-publisher', POSTADOR_DIR . 'languages/postador-pt_BR.mo' );
		}
	},
	0
);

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
