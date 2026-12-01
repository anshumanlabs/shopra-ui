import { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";
import Hero from "../components/Hero";
import ProductCard from "../components/ProductCard";
import CategoryCard from "../components/CategoryCard";
import { productService } from "../services/productService";
import type { Product } from "../types";
import { Link } from "react-router-dom";
import "./Home.css";

function Home() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    productService
      .getAll()
      .then((data) => {
        const content = Array.isArray(data)
          ? data
          : (data as { content?: Product[] }).content || [];
        setProducts(content as Product[]);
        setLoading(false);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : "Unable to load products.");
        setLoading(false);
      });
  }, []);

  if (loading) {
    return (
      <main className="home-loading">
        <Hero />
        <section className="products-section">
          <div className="section-heading">
            <div>
              <span className="section-tag">HANDPICKED FOR YOU</span>
              <h2>
                Trending Products<span>.</span>
              </h2>
              <p>Discover our most loved products.</p>
            </div>
            <Link to="/shop" className="view-all">
              View All <ArrowRight size={18} />
            </Link>
          </div>
          <div className="products-grid">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="product-skeleton" />
            ))}
          </div>
        </section>
      </main>
    );
  }

  return (
    <main>
      <Hero />
      {error ? (
        <section className="products-section" id="shop">
          <div className="section-heading">
            <div>
              <span className="section-tag">HANDPICKED FOR YOU</span>
              <h2>
                Trending Products<span>.</span>
              </h2>
              <p>Discover our most loved products.</p>
            </div>

            <Link to="/shop" className="view-all">
              View All <ArrowRight size={18} />
            </Link>
          </div>

          <div className="error-state">
            <h3>Something went wrong</h3>
            <p>
              {error.includes("offline") || error.includes("Unable to reach")
                ? "We're unable to reach the server. Please check your connection and try again."
                : "Something went wrong while loading products. Please try again later."}
            </p>
            <button
              className="primary-btn"
              onClick={() => {
                setError("");
                setLoading(true);
                productService
                  .getAll()
                  .then((data) => {
                    const content = Array.isArray(data)
                      ? data
                      : (data as { content?: Product[] }).content || [];
                    setProducts(content as Product[]);
                    setLoading(false);
                  })
                  .catch((err) => {
                    setError(err instanceof Error ? err.message : "Unable to load products.");
                    setLoading(false);
                  });
              }}
            >
              Try Again
            </button>
          </div>
        </section>
      ) : (
        <section className="products-section" id="shop">
          <div className="section-heading">
            <div>
              <span className="section-tag">HANDPICKED FOR YOU</span>

              <h2>
                Trending Products<span>.</span>
              </h2>

              <p>Discover our most loved products.</p>
            </div>

            <Link to="/shop" className="view-all">
              View All <ArrowRight size={18} />
            </Link>
          </div>

          <div className="products-grid">
            {products.slice(0, 4).map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </section>
      )}

      {/* Categories */}

      <section className="categories-section" id="categories">
        <div className="section-heading">
          <div>
            <h2>
              Shop by Category<span>.</span>
            </h2>
          </div>
        </div>
        <div className="category-grid">
          <CategoryCard number="01" name="Fashion" />
          <CategoryCard number="02" name="Electronics" />
          <CategoryCard number="03" name="Accessories" />
          <CategoryCard number="04" name="Footwear" />
        </div>
      </section>

      {/* Promotion */}

      <section className="promo-section" id="about">
        <div>
          <span className="section-tag">SPECIAL OFFER</span>

          <h2>Upgrade Your Style.</h2>

          <p>Get up to 30% off on selected products. Discover something extraordinary.</p>

          <Link to="/shop" className="primary-btn">
            Explore Deals <ArrowRight size={18} />
          </Link>
        </div>
      </section>
    </main>
  );
}

export default Home;
