
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import styled from "styled-components";
import { getProductImage } from "../utils/productImages";

const Page = styled.div`
  min-height: 100vh;
  padding: 125px 5% 70px;
  background: ${({ theme }) => theme.body};
  color: ${({ theme }) => theme.text};

  @media (max-width: 768px) {
    padding: 100px 16px 45px;
  }
`;

const Heading = styled.div`
  margin-bottom: 30px;

  h1 {
    font-size: clamp(25px, 3vw, 36px);
    font-weight: 600;
    margin: 0 0 8px;
  }

  p {
    margin: 0;
    opacity: 0.65;
    font-size: 14px;
  }
`;

const ProductGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 28px 18px;

  @media (max-width: 1024px) {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  @media (max-width: 600px) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 22px 12px;
  }
`;

const ProductCard = styled(Link)`
  display: block;
  color: inherit;
  text-decoration: none;
  min-width: 0;

  &:hover img {
    transform: scale(1.035);
  }
`;

const ImageWrapper = styled.div`
  width: 100%;
  aspect-ratio: 3 / 4;
  overflow: hidden;
  border-radius: 8px;
  background: rgba(128, 128, 128, 0.1);

  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
    transition: transform 0.35s ease;
  }
`;

const ProductInfo = styled.div`
  padding: 11px 2px;

  h3 {
    font-size: 15px;
    font-weight: 600;
    margin: 0 0 5px;
  }

  p {
    font-size: 13px;
    opacity: 0.65;
    margin: 0 0 7px;
  }

  strong {
    font-size: 15px;
    font-weight: 600;
  }

  @media (max-width: 600px) {
    h3 {
      font-size: 13px;
    }

    p {
      font-size: 12px;
    }

    strong {
      font-size: 14px;
    }
  }
`;

const Message = styled.div`
  padding: 60px 15px;
  text-align: center;
  font-size: 16px;
  opacity: 0.7;
`;

const SearchResults = () => {
  const [searchParams] = useSearchParams();
  const searchQuery = searchParams.get("q") || "";

  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    const fetchProducts = async () => {
      try {
        setLoading(true);
        setError("");

        const API_URL =
          import.meta.env.VITE_API_URL || "http://https://shadestyle.onrender.com";

        const response = await fetch(
          `${API_URL}/api/products?search=${encodeURIComponent(searchQuery)}`,
          { signal: controller.signal }
        );

        if (!response.ok) {
          throw new Error("Failed to fetch products");
        }

        const data = await response.json();

        setProducts(data.products || []);
      } catch (err) {
        if (err.name !== "AbortError") {
          console.error("Search results error:", err);
          setError("Unable to load products. Please try again.");
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    if (searchQuery.trim()) {
      fetchProducts();
    } 

    return () => controller.abort();
  }, [searchQuery]);

  return (
    <Page>
      <Heading>
        <h1>
          Search Results for "{searchQuery}"
        </h1>

        {!loading && !error && (
          <p>
            {products.length} products found
          </p>
        )}
      </Heading>

      {!searchQuery.trim() ? (
  <Message>Please enter a search term.</Message>
) : loading ? (
  <Message>Loading products...</Message>
) : error ? (
  <Message>{error}</Message>
) : products.length === 0 ? (
  <Message>
    No products found for "{searchQuery}".
  </Message>
) : (
  <ProductGrid>
          {products.map((product) => (
            <ProductCard
              key={product.id}
              to={`/product/${product.id}`}
            >
              <ImageWrapper>
                <img
                  src={getProductImage(product.image)}
                  alt={product.name}
                  loading="lazy"
                />
              </ImageWrapper>

              <ProductInfo>
                <h3>{product.name}</h3>

                <p>{product.category}</p>

                <strong>
                  ₹{Number(product.price).toLocaleString("en-IN")}
                </strong>
              </ProductInfo>
            </ProductCard>
          ))}
        </ProductGrid>
      )}
    </Page>
  );
};

export default SearchResults;
