
import React, { useState, useEffect, createContext, useContext, useCallback, useMemo, FC, ReactNode } from 'react';
import { HashRouter, Routes, Route, Link, useNavigate, useParams, useLocation } from 'react-router-dom';
import type { Product, Category, User, CartItem, Order } from './types';

// --- STORAGE UTILS ---
const Storage = {
    get<T,>(key: string, defaultValue: T): T {
        try {
            const value = localStorage.getItem(key);
            return value ? JSON.parse(value) : defaultValue;
        } catch (error) {
            console.error(`Error getting item ${key} from localStorage`, error);
            return defaultValue;
        }
    },
    set<T,>(key: string, value: T): void {
        try {
            localStorage.setItem(key, JSON.stringify(value));
        } catch (error)
        {
            console.error(`Error setting item ${key} in localStorage`, error);
        }
    },
};

// --- AUTH CONTEXT ---
interface AuthContextType {
    user: User | null;
    login: (email: string, pass: string) => boolean;
    logout: () => void;
    register: (name: string, email: string, pass: string) => boolean;
}
const AuthContext = createContext<AuthContextType | null>(null);

const AuthProvider: FC<{ children: ReactNode }> = ({ children }) => {
    const [user, setUser] = useState<User | null>(() => Storage.get('currentUser', null));
    const [users, setUsers] = useState<User[]>(() => {
        const storedUsers = Storage.get<User[]>('users', []);
        const adminExists = storedUsers.some(u => u.email === 'admin@huebooks.vn');
        if (!adminExists) {
            const adminUser: User = { id: 'admin-seed', name: 'Admin', email: 'admin@huebooks.vn', password: 'Admin@122', role: 'admin' };
            const defaultUser: User = { id: 'user-seed', name: 'User', email: 'user@gmail.com', password: 'User@122', role: 'customer' };
            const updatedUsers = [...storedUsers, adminUser, defaultUser];
            Storage.set('users', updatedUsers);
            return updatedUsers;
        }
        return storedUsers;
    });

    useEffect(() => {
        Storage.set('currentUser', user);
    }, [user]);

    useEffect(() => {
        Storage.set('users', users);
    }, [users]);

    const login = (email: string, pass: string) => {
        const foundUser = users.find(u => u.email === email && u.password === pass);
        if (foundUser) {
            setUser(foundUser);
            return true;
        }
        return false;
    };

    const logout = () => {
        setUser(null);
    };

    const register = (name: string, email: string, pass: string) => {
        if (users.some(u => u.email === email)) {
            return false; // Email exists
        }
        const newUser: User = { id: Date.now().toString(), name, email, password: pass, role: 'customer' };
        setUsers(prev => [...prev, newUser]);
        setUser(newUser);
        return true;
    };

    return (
        <AuthContext.Provider value={{ user, login, logout, register }}>
            {children}
        </AuthContext.Provider>
    );
};

const useAuth = () => {
    const context = useContext(AuthContext);
    if (!context) throw new Error('useAuth must be used within an AuthProvider');
    return context;
};

// --- CART CONTEXT ---
interface CartContextType {
    cart: CartItem[];
    addToCart: (product: Product, quantity: number) => void;
    updateQuantity: (productId: string, quantity: number) => void;
    removeFromCart: (productId: string) => void;
    clearCart: () => void;
    cartCount: number;
    subtotal: number;
}

const CartContext = createContext<CartContextType | null>(null);

const CartProvider: FC<{ children: ReactNode }> = ({ children }) => {
    const [cart, setCart] = useState<CartItem[]>(() => Storage.get('cart', []));

    useEffect(() => {
        Storage.set('cart', cart);
    }, [cart]);

    const addToCart = (product: Product, quantity: number) => {
        setCart(prev => {
            const existingItem = prev.find(item => item.product.id === product.id);
            if (existingItem) {
                return prev.map(item =>
                    item.product.id === product.id
                        ? { ...item, quantity: item.quantity + quantity }
                        : item
                );
            }
            return [...prev, { product, quantity }];
        });
    };

    const updateQuantity = (productId: string, quantity: number) => {
        if (quantity <= 0) {
            removeFromCart(productId);
        } else {
            setCart(prev =>
                prev.map(item =>
                    item.product.id === productId ? { ...item, quantity } : item
                )
            );
        }
    };

    const removeFromCart = (productId: string) => {
        setCart(prev => prev.filter(item => item.product.id !== productId));
    };
    
    const clearCart = () => setCart([]);

    const cartCount = useMemo(() => cart.reduce((count, item) => count + item.quantity, 0), [cart]);
    const subtotal = useMemo(() => cart.reduce((total, item) => total + item.product.price * item.quantity, 0), [cart]);

    return (
        <CartContext.Provider value={{ cart, addToCart, updateQuantity, removeFromCart, clearCart, cartCount, subtotal }}>
            {children}
        </CartContext.Provider>
    );
};

const useCart = () => {
    const context = useContext(CartContext);
    if (!context) throw new Error('useCart must be used within a CartProvider');
    return context;
};

// --- DATA CONTEXT & PROVIDER ---
interface DataContextType {
    products: Product[];
    categories: Category[];
    addProduct: (product: Product) => void;
    updateProduct: (product: Product) => void;
    deleteProduct: (productId: string) => void;
    loading: boolean;
    error: string | null;
}
const DataContext = createContext<DataContextType | null>(null);

const DataProvider: FC<{ children: ReactNode }> = ({ children }) => {
    const [products, setProducts] = useState<Product[]>([]);
    const [categories, setCategories] = useState<Category[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        const loadData = async () => {
            try {
                setLoading(true);
                const [productsRes, categoriesRes] = await Promise.all([
                    fetch('./data/products.json'),
                    fetch('./data/categories.json')
                ]);
                if (!productsRes.ok || !categoriesRes.ok) {
                    throw new Error('Failed to fetch seed data.');
                }
                const seedProducts: Product[] = await productsRes.json();
                const seedCategories: Category[] = await categoriesRes.json();

                const localProducts = Storage.get<Product[]>('localProducts', []);
                
                const combinedProducts = [...seedProducts];
                localProducts.forEach(localProd => {
                    const index = combinedProducts.findIndex(p => p.id === localProd.id);
                    if (index !== -1) {
                        combinedProducts[index] = localProd; // Update seed with local
                    } else {
                        combinedProducts.push(localProd); // Add new local
                    }
                });
                
                setProducts(combinedProducts);
                setCategories(seedCategories);
                setError(null);
            } catch (err) {
                setError(err instanceof Error ? err.message : 'An unknown error occurred.');
                console.error(err);
            } finally {
                setLoading(false);
            }
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
        loadData();
    }, []);

    const updateLocalProductsStorage = (updatedProducts: Product[]) => {
        const seedProductIds = new Set(); // In a real scenario, you'd fetch this or have it constant
        fetch('./data/products.json').then(res => res.json()).then(seed => {
            seed.forEach((p: Product) => seedProductIds.add(p.id));
            const localChanges = updatedProducts.filter(p => !seedProductIds.has(p.id) || JSON.stringify(p) !== JSON.stringify(seed.find((sp:Product) => sp.id === p.id)));
            Storage.set('localProducts', localChanges);
        });
    }

    const addProduct = (product: Product) => {
        setProducts(prev => {
            const newProducts = [...prev, product];
            updateLocalProductsStorage(newProducts);
            return newProducts;
        });
    };

    const updateProduct = (product: Product) => {
        setProducts(prev => {
            const newProducts = prev.map(p => p.id === product.id ? product : p);
            updateLocalProductsStorage(newProducts);
            return newProducts;
        });
    };

    const deleteProduct = (productId: string) => {
        setProducts(prev => {
            const newProducts = prev.filter(p => p.id !== productId);
            updateLocalProductsStorage(newProducts);
            return newProducts;
        });
    };


    return (
        <DataContext.Provider value={{ products, categories, addProduct, updateProduct, deleteProduct, loading, error }}>
            {children}
        </DataContext.Provider>
    );
};

const useData = () => {
    const context = useContext(DataContext);
    if (!context) throw new Error('useData must be used within a DataProvider');
    return context;
};

// --- UI COMPONENTS ---

const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount);
};

const StarRating: FC<{ rating: number }> = ({ rating }) => (
    <div className="flex items-center">
        {[...Array(5)].map((_, i) => (
            <svg key={i} className={`w-4 h-4 ${i < rating ? 'text-yellow-400' : 'text-gray-300'}`} fill="currentColor" viewBox="0 0 20 20">
                <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
            </svg>
        ))}
    </div>
);

const ProductCard: FC<{ product: Product }> = ({ product }) => {
    const { addToCart } = useCart();
    const [showToast, setShowToast] = useState(false);

    const handleAddToCart = () => {
        addToCart(product, 1);
        setShowToast(true);
        setTimeout(() => setShowToast(false), 2000);
    }
    return (
        <div className="bg-white rounded-lg shadow-md overflow-hidden transform hover:-translate-y-1 transition-transform duration-300">
            <Link to={`/product/${product.id}`} className="block">
                <img className="w-full h-48 object-cover" src={product.coverImage} alt={product.title} onError={(e) => e.currentTarget.src = 'https://picsum.photos/400/600'}/>
            </Link>
            <div className="p-4">
                <h3 className="font-semibold text-lg truncate h-7">{product.title}</h3>
                <p className="text-gray-600 text-sm mb-2">{product.author}</p>
                <div className="flex items-center justify-between mb-2">
                    <p className="text-indigo-600 font-bold text-xl">{formatCurrency(product.price)}</p>
                    <StarRating rating={product.rating} />
                </div>
                <button
                    onClick={handleAddToCart}
                    className="w-full bg-indigo-600 text-white py-2 rounded-md hover:bg-indigo-700 transition-colors"
                >
                    Thêm vào giỏ
                </button>
            </div>
            {showToast && <Toast message="Đã thêm vào giỏ hàng!" />}
        </div>
    );
};

const Toast: FC<{ message: string, type?: 'success' | 'error' }> = ({ message, type = 'success' }) => {
    const bgColor = type === 'success' ? 'bg-green-500' : 'bg-red-500';
    return (
        <div className={`fixed bottom-5 right-5 ${bgColor} text-white py-2 px-4 rounded-lg shadow-lg animate-bounce`}>
            {message}
        </div>
    );
};

const ProtectedRoute: FC<{ children: ReactNode }> = ({ children }) => {
    const { user } = useAuth();
    const navigate = useNavigate();

    useEffect(() => {
        if (!user || user.role !== 'admin') {
            navigate('/account', { replace: true });
        }
    }, [user, navigate]);

    return user && user.role === 'admin' ? <>{children}</> : null;
};


// --- HEADER & FOOTER ---

const Header: FC = () => {
    const { cartCount } = useCart();
    const { user, logout } = useAuth();
    const navigate = useNavigate();
    const [searchTerm, setSearchTerm] = useState('');
    const [showUserMenu, setShowUserMenu] = useState(false);

    const handleSearch = (e: React.FormEvent) => {
        e.preventDefault();
        if(searchTerm.trim()) {
            navigate(`/search?q=${encodeURIComponent(searchTerm.trim())}`);
            setSearchTerm('');
        }
    };

    return (
        <header className="bg-white shadow-md sticky top-0 z-50">
            <div className="container mx-auto px-4 py-4">
                <div className="flex justify-between items-center">
                    <Link to="/" className="text-2xl font-bold text-indigo-600">
                        📚 HueBooks
                    </Link>
                    <div className="hidden md:flex w-1/3">
                        <form onSubmit={handleSearch} className="w-full flex">
                            <input
                                type="text"
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                placeholder="Tìm kiếm sách..."
                                className="w-full px-4 py-2 border rounded-l-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                            />
                            <button type="submit" className="bg-indigo-600 text-white px-4 py-2 rounded-r-md hover:bg-indigo-700">
                                Tìm
                            </button>
                        </form>
                    </div>
                    <div className="flex items-center space-x-4">
                        <Link to="/cart" className="relative text-gray-600 hover:text-indigo-600">
                            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z"></path></svg>
                            {cartCount > 0 && (
                                <span className="absolute -top-2 -right-2 bg-red-500 text-white text-xs rounded-full h-5 w-5 flex items-center justify-center">{cartCount}</span>
                            )}
                        </Link>
                        <div className="relative">
                            <button onClick={() => setShowUserMenu(!showUserMenu)} className="text-gray-600 hover:text-indigo-600">
                                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"></path></svg>
                            </button>
                            {showUserMenu && (
                                <div className="absolute right-0 mt-2 w-48 bg-white rounded-md shadow-lg py-1 z-50">
                                    {user ? (
                                        <>
                                            <div className="px-4 py-2 text-sm text-gray-700 font-semibold">{user.name}</div>
                                            {user.role === 'admin' && (
                                                <Link to="/admin" className="block px-4 py-2 text-sm text-gray-700 hover:bg-gray-100" onClick={() => setShowUserMenu(false)}>Quản trị</Link>
                                            )}
                                            <button onClick={() => { logout(); setShowUserMenu(false); }} className="w-full text-left block px-4 py-2 text-sm text-gray-700 hover:bg-gray-100">
                                                Đăng xuất
                                            </button>
                                        </>
                                    ) : (
                                        <Link to="/account" className="block px-4 py-2 text-sm text-gray-700 hover:bg-gray-100" onClick={() => setShowUserMenu(false)}>
                                            Đăng nhập / Đăng ký
                                        </Link>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
                <nav className="mt-4 flex justify-center space-x-6">
                    <Link to="/" className="text-gray-600 hover:text-indigo-600">Trang chủ</Link>
                    <Link to="/products" className="text-gray-600 hover:text-indigo-600">Sản phẩm</Link>
                </nav>
            </div>
        </header>
    );
};

const Footer: FC = () => (
    <footer className="bg-white mt-auto py-6">
        <div className="container mx-auto px-4 text-center text-gray-600">
            <p>&copy; {new Date().getFullYear()} HueBooks. All rights reserved.</p>
            <p>Một sản phẩm giả lập cho mục đích demo.</p>
        </div>
    </footer>
);

// --- PAGES ---

const HomePage: FC = () => {
    const { products, loading } = useData();
    const newProducts = useMemo(() => [...products].sort((a,b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).slice(0, 4), [products]);
    const popularProducts = useMemo(() => [...products].sort((a,b) => b.rating - a.rating).slice(0, 4), [products]);

    return (
        <div className="container mx-auto px-4 py-8">
            <div className="bg-indigo-600 text-white rounded-lg p-8 mb-8 text-center">
                <h1 className="text-4xl font-bold mb-2">Chào mừng đến với HueBooks!</h1>
                <p className="text-lg">Khám phá thế giới tri thức và những câu chuyện kỳ diệu.</p>
            </div>
            
            <section className="mb-8">
                <h2 className="text-2xl font-bold mb-4">Sách Mới Nhất</h2>
                {loading ? <p>Đang tải...</p> : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-6">
                        {newProducts.map(p => <ProductCard key={p.id} product={p} />)}
                    </div>
                )}
            </section>

             <section>
                <h2 className="text-2xl font-bold mb-4">Sách Bán Chạy</h2>
                {loading ? <p>Đang tải...</p> : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-6">
                        {popularProducts.map(p => <ProductCard key={p.id} product={p} />)}
                    </div>
                )}
            </section>
        </div>
    );
};

const ProductsPage: FC = () => {
    const { products, categories, loading } = useData();
    const [filteredProducts, setFilteredProducts] = useState<Product[]>([]);
    const [filters, setFilters] = useState({
        category: 'all',
        price: 'all',
        sort: 'newest'
    });

    useEffect(() => {
        let tempProducts = [...products];

        // Filter by category
        if (filters.category !== 'all') {
            tempProducts = tempProducts.filter(p => p.categoryId === filters.category);
        }

        // Filter by price
        if (filters.price !== 'all') {
            const [min, max] = filters.price.split('-').map(Number);
            tempProducts = tempProducts.filter(p => p.price >= min && (max ? p.price <= max : true));
        }

        // Sort
        switch (filters.sort) {
            case 'price-asc':
                tempProducts.sort((a, b) => a.price - b.price);
                break;
            case 'price-desc':
                tempProducts.sort((a, b) => b.price - a.price);
                break;
            case 'newest':
            default:
                tempProducts.sort((a,b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
                break;
        }

        setFilteredProducts(tempProducts);
    }, [filters, products]);
    
    const handleFilterChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
        const { name, value } = e.target;
        setFilters(prev => ({ ...prev, [name]: value }));
    };

    return (
        <div className="container mx-auto px-4 py-8">
            <h1 className="text-3xl font-bold mb-6">Tất cả sản phẩm</h1>
            <div className="bg-white p-4 rounded-lg shadow-md mb-6 flex flex-wrap gap-4 items-center">
                <div className="flex-1 min-w-[150px]">
                    <label htmlFor="category" className="block text-sm font-medium text-gray-700">Thể loại</label>
                    <select id="category" name="category" value={filters.category} onChange={handleFilterChange} className="mt-1 block w-full pl-3 pr-10 py-2 text-base border-gray-300 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm rounded-md">
                        <option value="all">Tất cả</option>
                        {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                </div>
                <div className="flex-1 min-w-[150px]">
                    <label htmlFor="price" className="block text-sm font-medium text-gray-700">Giá</label>
                    <select id="price" name="price" value={filters.price} onChange={handleFilterChange} className="mt-1 block w-full pl-3 pr-10 py-2 text-base border-gray-300 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm rounded-md">
                        <option value="all">Tất cả</option>
                        <option value="0-100000">Dưới 100.000đ</option>
                        <option value="100000-200000">100.000đ - 200.000đ</option>
                        <option value="200000-500000">200.000đ - 500.000đ</option>
                        <option value="500000">Trên 500.000đ</option>
                    </select>
                </div>
                <div className="flex-1 min-w-[150px]">
                    <label htmlFor="sort" className="block text-sm font-medium text-gray-700">Sắp xếp</label>
                    <select id="sort" name="sort" value={filters.sort} onChange={handleFilterChange} className="mt-1 block w-full pl-3 pr-10 py-2 text-base border-gray-300 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm rounded-md">
                        <option value="newest">Mới nhất</option>
                        <option value="price-asc">Giá tăng dần</option>
                        <option value="price-desc">Giá giảm dần</option>
                    </select>
                </div>
            </div>
            {loading ? <p>Đang tải sản phẩm...</p> : (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
                    {filteredProducts.length > 0 ? filteredProducts.map(p => <ProductCard key={p.id} product={p} />) : <p>Không tìm thấy sản phẩm nào.</p>}
                </div>
            )}
        </div>
    );
};

const ProductDetailPage: FC = () => {
    const { id } = useParams<{ id: string }>();
    const { products } = useData();
    const { addToCart } = useCart();
    const [quantity, setQuantity] = useState(1);
    const [showToast, setShowToast] = useState(false);
    const product = products.find(p => p.id === id);

    if (!product) {
        return <div className="text-center py-10">Sản phẩm không tồn tại.</div>;
    }

    const handleAddToCart = () => {
        addToCart(product, quantity);
        setShowToast(true);
        setTimeout(() => setShowToast(false), 2000);
    }

    return (
        <div className="container mx-auto px-4 py-8">
            <div className="bg-white p-6 rounded-lg shadow-md grid md:grid-cols-2 gap-8">
                <div>
                    <img src={product.coverImage} alt={product.title} className="w-full rounded-lg shadow-lg" onError={(e) => e.currentTarget.src = 'https://picsum.photos/600/800'} />
                </div>
                <div>
                    <h1 className="text-3xl font-bold mb-2">{product.title}</h1>
                    <p className="text-gray-600 text-lg mb-4">Tác giả: {product.author}</p>
                    <StarRating rating={product.rating} />
                    <p className="text-3xl text-indigo-600 font-bold my-4">{formatCurrency(product.price)}</p>
                    <p className="text-gray-700 mb-6">{product.description}</p>
                    <div className="flex items-center space-x-4">
                        <input
                            type="number"
                            value={quantity}
                            onChange={(e) => setQuantity(Math.max(1, parseInt(e.target.value) || 1))}
                            className="w-20 px-3 py-2 border border-gray-300 rounded-md"
                            min="1"
                        />
                        <button onClick={handleAddToCart} className="flex-1 bg-indigo-600 text-white py-2 px-6 rounded-md hover:bg-indigo-700 transition-colors">
                            Thêm vào giỏ hàng
                        </button>
                    </div>
                </div>
            </div>
            {showToast && <Toast message="Đã thêm vào giỏ hàng!" />}
        </div>
    );
};

const SearchPage: FC = () => {
    const [searchParams] = useLocation().search.split('?q=');
    const query = decodeURIComponent(searchParams || '');
    const { products, loading } = useData();

    const searchResults = useMemo(() => {
        if (!query) return [];
        const lowerCaseQuery = query.toLowerCase();
        return products.filter(p => 
            p.title.toLowerCase().includes(lowerCaseQuery) ||
            p.author.toLowerCase().includes(lowerCaseQuery)
        );
    }, [query, products]);

    return (
        <div className="container mx-auto px-4 py-8">
            <h1 className="text-3xl font-bold mb-6">Kết quả tìm kiếm cho "{query}"</h1>
            {loading ? <p>Đang tìm kiếm...</p> : (
                 <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
                    {searchResults.length > 0 ? searchResults.map(p => <ProductCard key={p.id} product={p} />) : <p>Không tìm thấy sản phẩm nào phù hợp.</p>}
                </div>
            )}
        </div>
    )
};


const CartPage: FC = () => {
    const { cart, updateQuantity, removeFromCart, subtotal } = useCart();
    const [coupon, setCoupon] = useState('');
    const [discount, setDiscount] = useState(0);
    const shippingFee = 30000;

    const handleApplyCoupon = () => {
        if(coupon.toUpperCase() === 'HUE10' && subtotal > 200000) {
            setDiscount(subtotal * 0.1);
        } else {
            setDiscount(0);
            alert('Mã giảm giá không hợp lệ hoặc không đủ điều kiện.');
        }
    };
    
    const total = subtotal + shippingFee - discount;

    if (cart.length === 0) {
        return (
            <div className="container mx-auto px-4 py-8 text-center">
                <h1 className="text-3xl font-bold mb-4">Giỏ hàng của bạn</h1>
                <p>Giỏ hàng của bạn đang trống.</p>
                <Link to="/products" className="mt-4 inline-block bg-indigo-600 text-white py-2 px-4 rounded-md hover:bg-indigo-700">Tiếp tục mua sắm</Link>
            </div>
        );
    }
    
    return (
        <div className="container mx-auto px-4 py-8">
             <h1 className="text-3xl font-bold mb-6">Giỏ hàng của bạn</h1>
             <div className="grid md:grid-cols-3 gap-8">
                <div className="md:col-span-2 bg-white p-6 rounded-lg shadow-md">
                    {cart.map(item => (
                        <div key={item.product.id} className="flex items-center border-b py-4 last:border-b-0">
                            <img src={item.product.coverImage} alt={item.product.title} className="w-20 h-28 object-cover rounded-md" onError={(e) => e.currentTarget.src = 'https://picsum.photos/80/112'} />
                            <div className="ml-4 flex-grow">
                                <h3 className="font-semibold">{item.product.title}</h3>
                                <p className="text-gray-500 text-sm">{item.product.author}</p>
                                <p className="text-indigo-600 font-semibold mt-1">{formatCurrency(item.product.price)}</p>
                            </div>
                             <div className="flex items-center">
                                <input 
                                    type="number" 
                                    value={item.quantity}
                                    onChange={(e) => updateQuantity(item.product.id, parseInt(e.target.value))}
                                    className="w-16 p-1 border rounded-md text-center"
                                    min="1"
                                />
                                <button onClick={() => removeFromCart(item.product.id)} className="ml-4 text-gray-500 hover:text-red-500">
                                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>
                                </button>
                             </div>
                        </div>
                    ))}
                </div>

                <div className="md:col-span-1">
                    <div className="bg-white p-6 rounded-lg shadow-md">
                        <h2 className="text-xl font-bold mb-4">Tóm tắt đơn hàng</h2>
                         <div className="flex justify-between mb-2">
                            <span>Tạm tính</span>
                            <span>{formatCurrency(subtotal)}</span>
                        </div>
                        <div className="flex justify-between mb-2">
                            <span>Phí vận chuyển</span>
                            <span>{formatCurrency(shippingFee)}</span>
                        </div>
                         {discount > 0 && (
                             <div className="flex justify-between mb-2 text-green-600">
                                <span>Giảm giá</span>
                                <span>-{formatCurrency(discount)}</span>
                            </div>
                        )}
                        <div className="border-t my-4"></div>
                        <div className="flex justify-between font-bold text-lg">
                            <span>Tổng cộng</span>
                            <span>{formatCurrency(total)}</span>
                        </div>
                        <div className="mt-4">
                            <input type="text" value={coupon} onChange={e => setCoupon(e.target.value)} placeholder="Mã giảm giá" className="w-full p-2 border rounded-md" />
                            <button onClick={handleApplyCoupon} className="mt-2 w-full bg-gray-200 text-gray-800 py-2 rounded-md hover:bg-gray-300">Áp dụng</button>
                        </div>
                        <Link to="/checkout" state={{ discount, total, shippingFee }} className="mt-4 w-full block text-center bg-indigo-600 text-white py-2 rounded-md hover:bg-indigo-700">
                           Tiến hành thanh toán
                        </Link>
                    </div>
                </div>
             </div>
        </div>
    )
};

const CheckoutPage: FC = () => {
    const { cart, subtotal, clearCart } = useCart();
    const { user } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();
    const { discount = 0, total = 0, shippingFee = 30000 } = location.state || {};
    
    const [formData, setFormData] = useState({
        name: user?.name || '',
        phone: '',
        email: user?.email || '',
        address: '',
        note: '',
        paymentMethod: 'COD'
    });

    useEffect(() => {
        if (cart.length === 0) {
            navigate('/cart');
        }
    }, [cart, navigate]);
    
    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
        setFormData({...formData, [e.target.name]: e.target.value });
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        // Validation
        if (!formData.name || !formData.phone || !formData.email || !formData.address) {
            alert('Vui lòng điền đầy đủ thông tin bắt buộc.');
            return;
        }
        if (!/^\d{10}$/.test(formData.phone)) {
            alert('Số điện thoại không hợp lệ.');
            return;
        }
        if (!/^\S+@\S+\.\S+$/.test(formData.email)) {
             alert('Email không hợp lệ.');
            return;
        }

        const orderId = `HB-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.random().toString(36).substr(2, 5).toUpperCase()}`;
        const newOrder: Order = {
            id: orderId,
            userId: user?.id || null,
            customerInfo: { ...formData },
            items: cart,
            subtotal,
            shippingFee,
            discount,
            total: total > 0 ? total : subtotal + shippingFee - discount,
            paymentMethod: formData.paymentMethod,
            createdAt: new Date().toISOString()
        };

        const orders = Storage.get<Order[]>('orders', []);
        Storage.set('orders', [...orders, newOrder]);
        
        clearCart();
        navigate('/order-success', { state: { orderId: newOrder.id }});
    };
    
    return (
        <div className="container mx-auto px-4 py-8">
            <h1 className="text-3xl font-bold mb-6">Thanh toán</h1>
            <form onSubmit={handleSubmit} className="grid md:grid-cols-3 gap-8">
                <div className="md:col-span-2 bg-white p-6 rounded-lg shadow-md">
                    <h2 className="text-xl font-bold mb-4">Thông tin giao hàng</h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <label htmlFor="name" className="block text-sm font-medium text-gray-700">Họ và tên *</label>
                            <input type="text" name="name" id="name" value={formData.name} onChange={handleChange} required className="mt-1 block w-full border-gray-300 rounded-md shadow-sm" />
                        </div>
                         <div>
                            <label htmlFor="phone" className="block text-sm font-medium text-gray-700">Số điện thoại *</label>
                            <input type="tel" name="phone" id="phone" value={formData.phone} onChange={handleChange} required className="mt-1 block w-full border-gray-300 rounded-md shadow-sm" />
                        </div>
                        <div className="sm:col-span-2">
                             <label htmlFor="email" className="block text-sm font-medium text-gray-700">Email *</label>
                             <input type="email" name="email" id="email" value={formData.email} onChange={handleChange} required className="mt-1 block w-full border-gray-300 rounded-md shadow-sm" />
                        </div>
                        <div className="sm:col-span-2">
                            <label htmlFor="address" className="block text-sm font-medium text-gray-700">Địa chỉ *</label>
                            <input type="text" name="address" id="address" value={formData.address} onChange={handleChange} required className="mt-1 block w-full border-gray-300 rounded-md shadow-sm" />
                        </div>
                        <div className="sm:col-span-2">
                            <label htmlFor="note" className="block text-sm font-medium text-gray-700">Ghi chú</label>
                            <textarea name="note" id="note" value={formData.note} onChange={handleChange} rows={3} className="mt-1 block w-full border-gray-300 rounded-md shadow-sm"></textarea>
                        </div>
                    </div>
                </div>
                <div className="md:col-span-1">
                    <div className="bg-white p-6 rounded-lg shadow-md">
                         <h2 className="text-xl font-bold mb-4">Đơn hàng của bạn</h2>
                         {cart.map(item => (
                             <div key={item.product.id} className="flex justify-between items-start text-sm mb-2">
                                <span className="font-semibold truncate pr-2">{item.product.title} x {item.quantity}</span>
                                <span className="whitespace-nowrap">{formatCurrency(item.product.price * item.quantity)}</span>
                             </div>
                         ))}
                        <div className="border-t my-4"></div>
                         <div className="flex justify-between mb-2"><span>Tạm tính</span><span>{formatCurrency(subtotal)}</span></div>
                         <div className="flex justify-between mb-2"><span>Phí vận chuyển</span><span>{formatCurrency(shippingFee)}</span></div>
                         {discount > 0 && <div className="flex justify-between mb-2 text-green-600"><span>Giảm giá</span><span>-{formatCurrency(discount)}</span></div>}
                         <div className="border-t my-4"></div>
                         <div className="flex justify-between font-bold text-lg"><span>Tổng cộng</span><span>{formatCurrency(total > 0 ? total : subtotal + shippingFee - discount)}</span></div>

                        <div className="mt-6">
                            <h3 className="font-bold mb-2">Phương thức thanh toán</h3>
                            <div className="space-y-2">
                                <label className="flex items-center p-3 border rounded-md has-[:checked]:bg-indigo-50 has-[:checked]:border-indigo-500">
                                    <input type="radio" name="paymentMethod" value="COD" checked={formData.paymentMethod === 'COD'} onChange={handleChange} className="h-4 w-4 text-indigo-600 border-gray-300 focus:ring-indigo-500" />
                                    <span className="ml-3 text-sm font-medium text-gray-900">Thanh toán khi nhận hàng (COD)</span>
                                </label>
                                 <label className="flex items-center p-3 border rounded-md has-[:checked]:bg-indigo-50 has-[:checked]:border-indigo-500">
                                    <input type="radio" name="paymentMethod" value="CARD" checked={formData.paymentMethod === 'CARD'} onChange={handleChange} className="h-4 w-4 text-indigo-600 border-gray-300 focus:ring-indigo-500" />
                                    <span className="ml-3 text-sm font-medium text-gray-900">Thẻ giả lập (Demo)</span>
                                </label>
                            </div>
                        </div>

                         <button type="submit" className="mt-6 w-full bg-indigo-600 text-white py-3 rounded-md hover:bg-indigo-700 font-semibold">
                            Đặt hàng
                        </button>
                    </div>
                </div>
            </form>
        </div>
    );
};

const OrderSuccessPage: FC = () => {
    const location = useLocation();
    const orderId = location.state?.orderId;
    const [order, setOrder] = useState<Order | null>(null);

    useEffect(() => {
        if(orderId) {
            const orders = Storage.get<Order[]>('orders', []);
            const foundOrder = orders.find(o => o.id === orderId);
            if (foundOrder) setOrder(foundOrder);
        }
    }, [orderId]);
    
    if(!order) {
        return (
            <div className="container mx-auto px-4 py-8 text-center">
                 <h1 className="text-2xl font-bold">Không tìm thấy thông tin đơn hàng.</h1>
                 <Link to="/" className="mt-4 inline-block bg-indigo-600 text-white py-2 px-4 rounded-md hover:bg-indigo-700">Về trang chủ</Link>
            </div>
        )
    }

    return (
        <div className="container mx-auto px-4 py-8">
            <div className="max-w-2xl mx-auto bg-white p-8 rounded-lg shadow-md text-center">
                <svg className="w-16 h-16 mx-auto text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
                <h1 className="text-3xl font-bold mt-4 mb-2">Đặt hàng thành công!</h1>
                <p className="text-gray-600">Cảm ơn bạn đã mua sắm tại HueBooks. Đơn hàng của bạn đang được xử lý.</p>
                <div className="mt-6 text-left bg-gray-50 p-4 rounded-md border">
                    <h2 className="font-bold text-lg mb-2">Tóm tắt đơn hàng</h2>
                    <p><strong>Mã đơn hàng:</strong> {order.id}</p>
                    <p><strong>Khách hàng:</strong> {order.customerInfo.name}</p>
                    <p><strong>Tổng tiền:</strong> <span className="font-bold text-indigo-600">{formatCurrency(order.total)}</span></p>
                    <p><strong>Địa chỉ giao hàng:</strong> {order.customerInfo.address}</p>
                </div>
                <Link to="/products" className="mt-6 inline-block bg-indigo-600 text-white py-2 px-6 rounded-md hover:bg-indigo-700">Tiếp tục mua sắm</Link>
            </div>
        </div>
    );
};


const AccountPage: FC = () => {
    const [isLoginView, setIsLoginView] = useState(true);
    const { login, register, user } = useAuth();
    const navigate = useNavigate();
    
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');

    useEffect(() => {
        if(user) {
            navigate('/');
        }
    }, [user, navigate]);

    const validatePassword = (pass: string) => {
        return /^(?=.*\d)(?=.*[a-z])(?=.*[A-Z]).{8,}$/.test(pass);
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        setError('');

        if(isLoginView) {
            if(!login(email, password)) {
                setError('Email hoặc mật khẩu không đúng.');
            } else {
                navigate('/');
            }
        } else {
            if (!validatePassword(password)) {
                setError('Mật khẩu phải có ít nhất 8 ký tự, gồm chữ hoa, chữ thường và số.');
                return;
            }
            if(!register(name, email, password)) {
                setError('Email này đã được sử dụng.');
            } else {
                navigate('/');
            }
        }
    };
    
    return (
        <div className="container mx-auto px-4 py-8 flex justify-center">
            <div className="w-full max-w-md bg-white p-8 rounded-lg shadow-md">
                <h1 className="text-3xl font-bold mb-6 text-center">{isLoginView ? 'Đăng nhập' : 'Đăng ký'}</h1>
                <form onSubmit={handleSubmit} className="space-y-4">
                    {!isLoginView && (
                         <div>
                            <label className="block text-sm font-medium text-gray-700">Họ và tên</label>
                            <input type="text" value={name} onChange={e => setName(e.target.value)} required className="mt-1 block w-full border-gray-300 rounded-md shadow-sm" />
                        </div>
                    )}
                    <div>
                        <label className="block text-sm font-medium text-gray-700">Email</label>
                        <input type="email" value={email} onChange={e => setEmail(e.target.value)} required className="mt-1 block w-full border-gray-300 rounded-md shadow-sm" />
                    </div>
                     <div>
                        <label className="block text-sm font-medium text-gray-700">Mật khẩu</label>
                        <input type="password" value={password} onChange={e => setPassword(e.target.value)} required className="mt-1 block w-full border-gray-300 rounded-md shadow-sm" />
                    </div>
                    {error && <p className="text-red-500 text-sm">{error}</p>}
                    <button type="submit" className="w-full bg-indigo-600 text-white py-2 rounded-md hover:bg-indigo-700">
                        {isLoginView ? 'Đăng nhập' : 'Đăng ký'}
                    </button>
                </form>
                <p className="mt-4 text-center text-sm">
                    {isLoginView ? "Chưa có tài khoản?" : "Đã có tài khoản?"}
                    <button onClick={() => setIsLoginView(!isLoginView)} className="ml-1 text-indigo-600 hover:underline">
                        {isLoginView ? 'Đăng ký ngay' : 'Đăng nhập'}
                    </button>
                </p>
            </div>
        </div>
    );
};

const AdminPage: FC = () => {
    const { products, categories, addProduct, updateProduct, deleteProduct } = useData();
    const [isFormVisible, setIsFormVisible] = useState(false);
    const [editingProduct, setEditingProduct] = useState<Product | null>(null);

    const handleAddNew = () => {
        setEditingProduct(null);
        setIsFormVisible(true);
    };

    const handleEdit = (product: Product) => {
        setEditingProduct(product);
        setIsFormVisible(true);
    };

    const handleDelete = (productId: string) => {
        if (window.confirm('Bạn có chắc muốn xoá sản phẩm này?')) {
            deleteProduct(productId);
        }
    };

    const handleFormSave = (product: Product) => {
        if (editingProduct) {
            updateProduct(product);
        } else {
            addProduct(product);
        }
        setIsFormVisible(false);
        setEditingProduct(null);
    };
    
    return (
        <div className="container mx-auto px-4 py-8">
            <div className="flex justify-between items-center mb-6">
                <h1 className="text-3xl font-bold">Quản trị sản phẩm</h1>
                <button onClick={handleAddNew} className="bg-indigo-600 text-white py-2 px-4 rounded-md hover:bg-indigo-700">Thêm sản phẩm mới</button>
            </div>
            
            {isFormVisible && (
                <AdminProductForm 
                    product={editingProduct}
                    categories={categories} 
                    onSave={handleFormSave} 
                    onCancel={() => {setIsFormVisible(false); setEditingProduct(null);}} 
                />
            )}

            <div className="bg-white p-6 rounded-lg shadow-md">
                <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left text-gray-500">
                        <thead className="text-xs text-gray-700 uppercase bg-gray-50">
                            <tr>
                                <th scope="col" className="px-6 py-3">Ảnh bìa</th>
                                <th scope="col" className="px-6 py-3">Tiêu đề</th>
                                <th scope="col" className="px-6 py-3">Tác giả</th>
                                <th scope="col" className="px-6 py-3">Giá</th>
                                <th scope="col" className="px-6 py-3">Hành động</th>
                            </tr>
                        </thead>
                        <tbody>
                            {products.map(p => (
                                <tr key={p.id} className="bg-white border-b hover:bg-gray-50">
                                    <td className="px-6 py-4">
                                        <img src={p.coverImage} alt={p.title} className="w-12 h-16 object-cover" onError={(e) => e.currentTarget.src = 'https://picsum.photos/48/64'}/>
                                    </td>
                                    <td className="px-6 py-4 font-medium text-gray-900">{p.title}</td>
                                    <td className="px-6 py-4">{p.author}</td>
                                    <td className="px-6 py-4">{formatCurrency(p.price)}</td>
                                    <td className="px-6 py-4 space-x-2">
                                        <button onClick={() => handleEdit(p)} className="font-medium text-indigo-600 hover:underline">Sửa</button>
                                        <button onClick={() => handleDelete(p.id)} className="font-medium text-red-600 hover:underline">Xoá</button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
};

const AdminProductForm: FC<{ product: Product | null, categories: Category[], onSave: (product: Product) => void, onCancel: () => void }> = ({ product, categories, onSave, onCancel }) => {
    const [formData, setFormData] = useState<Omit<Product, 'id' | 'createdAt' | 'rating' | 'stock'>>({
        title: '', author: '', price: 0, description: '', coverImage: '', categoryId: categories[0]?.id || ''
    });
    const [coverImageFile, setCoverImageFile] = useState<string | ArrayBuffer | null>(null);

    useEffect(() => {
        if(product) {
            setFormData({
                title: product.title,
                author: product.author,
                price: product.price,
                description: product.description,
                coverImage: product.coverImage,
                categoryId: product.categoryId
            });
            setCoverImageFile(product.coverImage);
        } else {
            setFormData({
                title: '', author: '', price: 0, description: '', coverImage: '', categoryId: categories[0]?.id || ''
            });
            setCoverImageFile(null);
        }
    }, [product, categories]);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: name === 'price' ? parseFloat(value) : value }));
    };

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            const reader = new FileReader();
            reader.onloadend = () => {
                setCoverImageFile(reader.result);
            };
            reader.readAsDataURL(file);
        }
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        const finalProduct: Product = {
            id: product?.id || `local-${Date.now()}`,
            ...formData,
            coverImage: coverImageFile as string,
            rating: product?.rating || Math.floor(Math.random() * 2) + 4,
            stock: product?.stock || 50,
            createdAt: product?.createdAt || new Date().toISOString()
        };
        onSave(finalProduct);
    };

    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex justify-center items-center z-50">
            <div className="bg-white p-8 rounded-lg shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
                <h2 className="text-2xl font-bold mb-6">{product ? 'Sửa sản phẩm' : 'Thêm sản phẩm mới'}</h2>
                <form onSubmit={handleSubmit} className="space-y-4">
                     <div>
                        <label className="block text-sm font-medium text-gray-700">Tiêu đề</label>
                        <input type="text" name="title" value={formData.title} onChange={handleChange} required className="mt-1 block w-full border-gray-300 rounded-md shadow-sm" />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700">Tác giả</label>
                        <input type="text" name="author" value={formData.author} onChange={handleChange} required className="mt-1 block w-full border-gray-300 rounded-md shadow-sm" />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700">Giá</label>
                        <input type="number" name="price" value={formData.price} onChange={handleChange} required className="mt-1 block w-full border-gray-300 rounded-md shadow-sm" />
                    </div>
                     <div>
                        <label className="block text-sm font-medium text-gray-700">Thể loại</label>
                        <select name="categoryId" value={formData.categoryId} onChange={handleChange} required className="mt-1 block w-full border-gray-300 rounded-md shadow-sm">
                            {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                        </select>
                    </div>
                     <div>
                        <label className="block text-sm font-medium text-gray-700">Mô tả</label>
                        <textarea name="description" value={formData.description} onChange={handleChange} rows={4} required className="mt-1 block w-full border-gray-300 rounded-md shadow-sm"></textarea>
                    </div>
                     <div>
                        <label className="block text-sm font-medium text-gray-700">Ảnh bìa</label>
                        <input type="file" onChange={handleFileChange} accept="image/*" className="mt-1 block w-full" />
                        {coverImageFile && <img src={coverImageFile as string} alt="Preview" className="mt-2 h-32 object-cover" />}
                    </div>
                    <div className="flex justify-end space-x-4">
                        <button type="button" onClick={onCancel} className="bg-gray-200 text-gray-800 py-2 px-4 rounded-md hover:bg-gray-300">Huỷ</button>
                        <button type="submit" className="bg-indigo-600 text-white py-2 px-4 rounded-md hover:bg-indigo-700">Lưu</button>
                    </div>
                </form>
            </div>
        </div>
    );
};


// --- APP ---
const App: FC = () => {
    return (
        <AuthProvider>
            <DataProvider>
                <CartProvider>
                    <HashRouter>
                        <div className="min-h-screen flex flex-col">
                            <Header />
                            <main className="flex-grow">
                                <Routes>
                                    <Route path="/" element={<HomePage />} />
                                    <Route path="/products" element={<ProductsPage />} />
                                    <Route path="/product/:id" element={<ProductDetailPage />} />
                                    <Route path="/search" element={<SearchPage />} />
                                    <Route path="/cart" element={<CartPage />} />
                                    <Route path="/checkout" element={<CheckoutPage />} />
                                    <Route path="/order-success" element={<OrderSuccessPage />} />
                                    <Route path="/account" element={<AccountPage />} />
                                    <Route path="/admin" element={<ProtectedRoute><AdminPage /></ProtectedRoute>} />
                                </Routes>
                            </main>
                            <Footer />
                        </div>
                    </HashRouter>
                </CartProvider>
            </DataProvider>
        </AuthProvider>
    );
};

export default App;
