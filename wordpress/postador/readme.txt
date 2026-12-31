=== Postador.site Social Publisher ===
Contributors: gcastro
Tags: social media, auto post, instagram, facebook, scheduler
Requires at least: 6.2
Tested up to: 7.2
Requires PHP: 7.4
Stable tag: 1.2.0
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

Official Postador.site plugin: posts to your social networks, and cancels the scheduled send if you unpublish the post.

== Description ==

This is the official plugin of [Postador.site](https://postador.site), a Brazilian service that publishes to social networks. It works only with Postador.site.

Schedule the networks for later without worrying about a post you take back: if you unpublish the post before the scheduled time, the plugin cancels the send to the networks.

When you publish a post, it goes to the Facebook, Instagram, Threads, TikTok, Pinterest and Bluesky accounts you connected to Postador.site, with the featured image, a caption and the link.

* Choose in each post whether it goes to the networks, or turn on automatic sending.
* Use a caption template with title, excerpt, link and hashtags, or write a caption for each post.
* Send right away, some time later or on a set date.
* See inside the post what was published on each network, with the link, and the reason when something fails.
* Works in the block editor and in the classic editor.

You need a Postador account. The plugin also works with a free account, within its limits, and paid plans have higher limits. The limits belong to the service: the plugin itself has no locked features. TikTok requires you to confirm each post in Postador before it goes out. YouTube and X do not receive posts through this plugin.

The Postador dashboard is in Portuguese.

== Installation ==

1. Install and activate the plugin.
2. In Postador, connect your social networks and create a key on the [API screen](https://postador.site/app/api).
3. In WordPress, open Settings › Postador, paste the key and choose the company and the accounts.

To keep the key out of the database, define POSTADOR_API_KEY in your wp-config.php file.

== External services ==

This plugin relies on Postador.site, the service that publishes to the social networks. Nothing is sent until you connect an account with an API key.

After that, the plugin contacts https://postador.site/api/v1 in these cases:

* When you connect the account or open the plugin settings, it sends the API key to read your plan, companies and accounts.
* When you send a post, it sends the API key, the caption (title, excerpt, link and tags of the post, or the text you wrote), the image, the chosen accounts and the chosen date.
* When you open a post that was sent, or cancel or retry a send, it sends the API key and the identifier of the send.

Postador then delivers the caption and the image to the social networks you connected.

The service is provided by Postador.site: [terms of use](https://postador.site/termos), [privacy policy](https://postador.site/privacidade).

== Frequently Asked Questions ==

= What happens if the post has no image? =

The networks need an image. The plugin uses the featured image, the first image in the text or the default image from the settings. Without any of them, the post is not sent and the reason is shown on the screen.

= Do old posts go to the networks? =

No. Automatic sending only applies to new posts. To send an old one, open the post and click "Send to networks".

= Can it publish the same post twice? =

Each send has a unique identifier. If the connection drops, the plugin repeats the same request and Postador does not publish it again.

== Screenshots ==

1. Plugin settings: accounts, automatic sending and caption template.
2. Choose the accounts, the caption and the date in each post.
3. See what was published on each network.

== Changelog ==

= 1.2.0 =
* New name: Postador.site Social Publisher.

= 1.1.0 =
* Screens in English and Brazilian Portuguese.

= 1.0.0 =
* First version.
