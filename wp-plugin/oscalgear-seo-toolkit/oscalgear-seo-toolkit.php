<?php
/**
 * Plugin Name: OSCAL GEAR SEO, Analytics & Related Posts Toolkit
 * Plugin URI:  https://www.phamnguyenduchau.id.vn/
 * Description: Plugin nhẹ tự phát triển giúp kết nối Google Search Console, Google Analytics 4, xuất Schema Article JSON-LD, tính thời gian đọc và hiển thị Bài viết liên quan chuẩn giao diện OSCAL GEAR.
 * Version:     1.0.0
 * Author:      OSCAL GEAR Team
 * Author URI:  https://www.phamnguyenduchau.id.vn/
 * License:     GPL-2.0+
 * Text Domain: oscalgear-seo-toolkit
 * Requires at least: 6.0
 * Requires PHP: 7.4
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Chặn truy cập trực tiếp vào file PHP.
}

define( 'OSCAL_TOOLKIT_VERSION', '1.0.0' );
define( 'OSCAL_TOOLKIT_URL', plugin_dir_url( __FILE__ ) );

if ( ! class_exists( 'Oscal_Gear_SEO_Toolkit' ) ) {

	class Oscal_Gear_SEO_Toolkit {

		/**
		 * Tên option lưu trong bảng wp_options.
		 */
		const OPTION_NAME = 'oscalgear_toolkit_options';

		/**
		 * Khởi tạo các hook WordPress.
		 */
		public function __construct() {
			add_action( 'admin_menu', array( $this, 'register_admin_menu' ) );
			add_action( 'admin_init', array( $this, 'register_settings' ) );
			add_action( 'wp_enqueue_scripts', array( $this, 'enqueue_assets' ) );
			add_action( 'wp_head', array( $this, 'inject_head_tags' ), 1 );
			add_filter( 'the_content', array( $this, 'append_toolkit_to_content' ) );
			add_shortcode( 'oscal_related_posts', array( $this, 'related_posts_shortcode' ) );
		}

		/**
		 * Lấy cấu hình hiện tại kèm giá trị mặc định.
		 */
		public function get_options() {
			$defaults = array(
				// Điền sẵn mã thật để site kết nối Analytics/Search Console ngay khi kích hoạt; vẫn đổi được trong Cài đặt.
				'ga4_id'         => 'G-BK349MGZC8',
				'gsc_code'       => 'TSWnCJpVI1jUO1o5Q7GLfwBEqB_5npSibXlcZo9JA7c',
				'enable_related' => 1,
			);
			$saved = get_option( self::OPTION_NAME, array() );
			return wp_parse_args( is_array( $saved ) ? $saved : array(), $defaults );
		}

		/**
		 * Phần 1: Đăng ký menu Cài đặt -> OSCAL SEO & Analytics trong WP Admin.
		 */
		public function register_admin_menu() {
			add_options_page(
				'OSCAL GEAR SEO & Analytics',
				'OSCAL SEO & Analytics',
				'manage_options',
				'oscalgear-seo-toolkit',
				array( $this, 'render_settings_page' )
			);
		}

		/**
		 * Đăng ký và làm sạch dữ liệu (Sanitize) bằng Settings API.
		 */
		public function register_settings() {
			register_setting(
				'oscalgear_toolkit_group',
				self::OPTION_NAME,
				array( $this, 'sanitize_options' )
			);
		}

		public function sanitize_options( $input ) {
			$clean = array();
			$clean['ga4_id']         = isset( $input['ga4_id'] ) ? sanitize_text_field( trim( $input['ga4_id'] ) ) : '';
			$clean['gsc_code']       = isset( $input['gsc_code'] ) ? sanitize_text_field( trim( $input['gsc_code'] ) ) : '';
			$clean['enable_related'] = ! empty( $input['enable_related'] ) ? 1 : 0;
			return $clean;
		}

		/**
		 * Giao diện trang cài đặt trong Admin.
		 */
		public function render_settings_page() {
			if ( ! current_user_can( 'manage_options' ) ) {
				return;
			}
			$opts = $this->get_options();
			?>
			<div class="wrap">
				<h1>OSCAL GEAR — SEO, Analytics &amp; Related Posts Toolkit</h1>
				<p>Cấu hình kết nối Google Search Console, Google Analytics 4 và hiển thị bài viết liên quan tự động.</p>
				<form method="post" action="options.php">
					<?php settings_fields( 'oscalgear_toolkit_group' ); ?>
					<table class="form-table" role="presentation">
						<tr>
							<th scope="row"><label for="oscal_ga4_id">Google Analytics 4 ID</label></th>
							<td>
								<input name="<?php echo esc_attr( self::OPTION_NAME ); ?>[ga4_id]" id="oscal_ga4_id" type="text" value="<?php echo esc_attr( $opts['ga4_id'] ); ?>" class="regular-text" placeholder="G-XXXXXXXXXX" />
								<p class="description">Nhập Measurement ID từ Google Analytics 4 (ví dụ: <code>G-ABC1234567</code>).</p>
							</td>
						</tr>
						<tr>
							<th scope="row"><label for="oscal_gsc_code">Google Search Console Code</label></th>
							<td>
								<input name="<?php echo esc_attr( self::OPTION_NAME ); ?>[gsc_code]" id="oscal_gsc_code" type="text" value="<?php echo esc_attr( $opts['gsc_code'] ); ?>" class="regular-text" placeholder="Mã xác minh thẻ HTML" />
								<p class="description">Chỉ nhập phần giá trị <code>content="..."</code> trong thẻ meta <code>google-site-verification</code>.</p>
							</td>
						</tr>
						<tr>
							<th scope="row">Bài viết liên quan &amp; Thời gian đọc</th>
							<td>
								<label>
									<input name="<?php echo esc_attr( self::OPTION_NAME ); ?>[enable_related]" type="checkbox" value="1" <?php checked( 1, $opts['enable_related'] ); ?> />
									Tự động hiển thị thời gian đọc và 3 bài viết liên quan ở cuối mỗi bài blog
								</label>
								<p class="description">Hoặc chèn thủ công bằng shortcode: <code>[oscal_related_posts limit="3"]</code></p>
							</td>
						</tr>
					</table>
					<?php submit_button( 'Lưu cấu hình' ); ?>
				</form>
			</div>
			<?php
		}

		/**
		 * Phần 2: Nạp CSS giao diện cho frontend.
		 */
		public function enqueue_assets() {
			if ( is_singular( 'post' ) || is_home() || is_archive() ) {
				wp_enqueue_style(
					'oscal-toolkit-style',
					OSCAL_TOOLKIT_URL . 'assets/css/oscal-toolkit.css',
					array(),
					OSCAL_TOOLKIT_VERSION
				);
			}
		}

		/**
		 * Phần 3: Chèn Google Search Console, GA4 và Schema Article JSON-LD vào <head>.
		 */
		public function inject_head_tags() {
			$opts = $this->get_options();

			if ( ! empty( $opts['gsc_code'] ) ) {
				echo '<meta name="google-site-verification" content="' . esc_attr( $opts['gsc_code'] ) . '" />' . "\n";
			}

			if ( ! empty( $opts['ga4_id'] ) ) {
				$ga_id = esc_attr( $opts['ga4_id'] );
				?>
				<script async src="https://www.googletagmanager.com/gtag/js?id=<?php echo $ga_id; ?>"></script>
				<script>
					window.dataLayer = window.dataLayer || [];
					function gtag(){dataLayer.push(arguments);}
					gtag('js', new Date());
					gtag('config', '<?php echo esc_js( $opts['ga4_id'] ); ?>');
				</script>
				<?php
			}

			if ( is_singular( 'post' ) ) {
				$post_id = get_the_ID();
				$schema  = array(
					'@context'      => 'https://schema.org',
					'@type'         => 'Article',
					'headline'      => get_the_title( $post_id ),
					'datePublished' => get_the_date( 'c', $post_id ),
					'dateModified'  => get_the_modified_date( 'c', $post_id ),
					'author'        => array(
						'@type' => 'Person',
						'name'  => get_the_author_meta( 'display_name', get_post_field( 'post_author', $post_id ) ),
					),
					'publisher'     => array(
						'@type' => 'Organization',
						'name'  => get_bloginfo( 'name' ),
					),
				);
				$thumb_url = get_the_post_thumbnail_url( $post_id, 'full' );
				if ( $thumb_url ) {
					$schema['image'] = $thumb_url;
				}
				echo '<script type="application/ld+json">' . wp_json_encode( $schema, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES ) . '</script>' . "\n";
			}
		}

		/**
		 * Phần 4: Tính thời gian đọc ước tính (200 từ/phút).
		 */
		public function calculate_reading_time( $content ) {
			$plain_text = wp_strip_all_tags( $content );
			$words      = preg_split( '/\s+/u', trim( $plain_text ), -1, PREG_SPLIT_NO_EMPTY );
			$word_count = is_array( $words ) ? count( $words ) : 0;
			return max( 1, (int) ceil( $word_count / 200 ) );
		}

		/**
		 * Truy vấn tối đa $limit bài viết liên quan cùng chuyên mục.
		 */
		public function get_related_posts_html( $post_id, $limit = 3 ) {
			$categories = wp_get_post_categories( $post_id );
			if ( empty( $categories ) ) {
				return '';
			}

			$query = new WP_Query(
				array(
					'category__in'        => $categories,
					'post__not_in'        => array( $post_id ),
					'posts_per_page'      => absint( $limit ),
					'ignore_sticky_posts' => true,
					'post_status'         => 'publish',
				)
			);

			if ( ! $query->have_posts() ) {
				return '';
			}

			ob_start();
			?>
			<section class="oscal-related-wrap" aria-label="Bài viết liên quan">
				<h3 class="oscal-related-heading">Bài viết liên quan</h3>
				<div class="oscal-related-grid">
					<?php
					while ( $query->have_posts() ) :
						$query->the_post();
						?>
						<article class="oscal-related-card">
							<a href="<?php the_permalink(); ?>" class="oscal-related-link">
								<span class="oscal-related-date"><?php echo esc_html( get_the_date( 'd/m/Y' ) ); ?></span>
								<h4 class="oscal-related-title"><?php the_title(); ?></h4>
							</a>
						</article>
						<?php
					endwhile;
					?>
				</div>
			</section>
			<?php
			wp_reset_postdata();
			return ob_get_clean();
		}

		/**
		 * Tự động gắn badge thời gian đọc và Bài viết liên quan vào nội dung bài viết.
		 */
		public function append_toolkit_to_content( $content ) {
			if ( ! is_singular( 'post' ) || ! in_the_loop() || ! is_main_query() ) {
				return $content;
			}

			$opts = $this->get_options();
			if ( empty( $opts['enable_related'] ) ) {
				return $content;
			}

			$minutes = $this->calculate_reading_time( $content );
			$badge   = '<div class="oscal-reading-badge">Thời gian đọc ước tính: <strong>' . esc_html( $minutes ) . ' phút</strong></div>';
			$related = $this->get_related_posts_html( get_the_ID(), 3 );

			return $badge . $content . $related;
		}

		/**
		 * Shortcode [oscal_related_posts limit="3"].
		 */
		public function related_posts_shortcode( $atts ) {
			if ( ! is_singular( 'post' ) ) {
				return '';
			}
			$atts = shortcode_atts( array( 'limit' => 3 ), $atts, 'oscal_related_posts' );
			return $this->get_related_posts_html( get_the_ID(), (int) $atts['limit'] );
		}
	}

	new Oscal_Gear_SEO_Toolkit();
}
