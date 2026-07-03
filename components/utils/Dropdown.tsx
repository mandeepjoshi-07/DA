import React, { useState, useEffect, useRef } from 'react';

const Dropdown = ({ options }) => {
  const [items, setItems] = useState([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [dropdownVisible, setDropdownVisible] = useState(false);
  const [selectedItem, setSelectedItem] = useState('');
  const itemsPerPage = 5;
  const dropdownRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    setItems(options);
  }, [options]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target) && inputRef.current && !inputRef.current.contains(event.target)) {
        setDropdownVisible(false);
      }
    };

    document.addEventListener('click', handleClickOutside);
    return () => {
      document.removeEventListener('click', handleClickOutside);
    };
  }, [dropdownRef, inputRef]);

  const renderDropdownContent = () => {
    const start = (currentPage - 1) * itemsPerPage;
    const end = start + itemsPerPage;
    const pageItems = items.slice(start, end);

    return pageItems.map((item, index) => (
      <div
        key={index}
        onClick={() => {
          setSelectedItem(`${item.name} - ${item.heatLoad}(BTU/hr)`);
          setDropdownVisible(false);
        }}
      >
        {`${item.name} - ${item.heatLoad}(BTU/hr)`}
      </div>
    ));
  };

  const renderPagination = () => {
    const totalPages = Math.ceil(items.length / itemsPerPage);

    return (
      <div className="paginationDropdown">
        <button 
          className={currentPage === 1 ? 'disabled' : 'btnDropdown'}
          onClick={(event) => {
            event.stopPropagation();
            if (currentPage > 1) {
              setCurrentPage(currentPage - 1);
            }
          }}
          disabled={currentPage === 1}
        >
          &#x2190;
        </button>
        <button
          className={currentPage === totalPages ? 'disabled' : 'btnDropdown'}
          onClick={(event) => {
            event.stopPropagation();
            if (currentPage < totalPages) {
              setCurrentPage(currentPage + 1);
            }
          }}
          disabled={currentPage === totalPages}
        >
          &#x2192;
        </button>
      </div>
    );
  };

  return (
    <div className="dropdown-container" ref={dropdownRef}>
      <input
        type="text"
        id="dropdownInput"
        placeholder="Model Name and Heat Load"
        value={selectedItem}
        ref={inputRef}
        onClick={() => setDropdownVisible(true)}
      />
      {dropdownVisible && (
        <div className="dropdownList">
          <div className="dropdown-content">{renderDropdownContent()}</div>
          {renderPagination()}
        </div>
      )}
    </div>
  );
};

export default Dropdown;
